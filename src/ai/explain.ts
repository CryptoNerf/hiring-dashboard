import type { Explanation } from '../core/types.js'
import type { Facts } from './facts.js'
import { findProblems } from './guard.js'
import { retryPrompt, SYSTEM_PROMPT, userPrompt } from './prompt.js'

export interface ModelConfig {
  /** Адрес любого API в формате OpenAI, без /chat/completions на конце. */
  baseUrl: string
  apiKey: string
  model: string
  /** Вторая модель на случай, если первая недоступна. */
  fallbackModel?: string
}

/**
 * Сколько ждём, мс. Общий предел меньше 20 секунд: остаток уходит на дорогу до браузера.
 * Первой модели даём не всё время, чтобы вторая успела ответить.
 */
export const LIMITS = { total: 19_000, first: 11_000 }

type Message = { role: 'system' | 'user' | 'assistant'; content: string }

async function ask(config: ModelConfig, messages: Message[], signal: AbortSignal): Promise<string> {
  const response = await fetch(`${config.baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` },
    body: JSON.stringify({
      model: config.model,
      messages,
      temperature: 0.2,
      // С рассуждениями бесплатные модели не успевают ответить вовремя. Поле понимает только OpenRouter.
      ...(config.baseUrl.includes('openrouter.ai') && { reasoning: { enabled: false } }),
    }),
    signal,
  })
  if (!response.ok) throw new Error(`Модель ответила с кодом ${response.status}`)
  const data = (await response.json()) as { choices?: { message?: { content?: string } }[] }
  return data.choices?.[0]?.message?.content ?? ''
}

/** Модели любят обернуть JSON в пояснения, поэтому берём всё от первой скобки до последней. */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
  } catch {
    return null
  }
}

/** Спрашивает модель и проверяет ответ. Ошиблась: даём одну попытку исправиться, потом сдаёмся. */
export async function explainWithModel(
  facts: Facts,
  config: ModelConfig,
  signal: AbortSignal = AbortSignal.timeout(LIMITS.total),
): Promise<Explanation> {
  const messages: Message[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: userPrompt(facts) },
  ]
  let problems: string[] = []

  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await ask(config, messages, signal)
    const answer = parseJson(text)
    problems = findProblems(answer, facts)
    if (problems.length === 0) return answer as Explanation
    messages.push({ role: 'assistant', content: text }, { role: 'user', content: retryPrompt(problems) })
  }
  throw new GuardError(problems)
}

/** Спрашивает первую модель, а если ответа нет или он не прошёл проверку, вторую. Возвращает и имя ответившей. */
export async function explainWithFallback(
  facts: Facts,
  config: ModelConfig,
  limits = LIMITS,
): Promise<{ explanation: Explanation; model: string }> {
  const { fallbackModel } = config
  const models = fallbackModel && fallbackModel !== config.model ? [config.model, fallbackModel] : [config.model]
  const total = AbortSignal.timeout(limits.total)
  let failure: unknown

  for (const [i, model] of models.entries()) {
    const isLast = i === models.length - 1
    const signal = isLast ? total : AbortSignal.any([total, AbortSignal.timeout(limits.first)])
    try {
      return { explanation: await explainWithModel(facts, { ...config, model }, signal), model }
    } catch (error) {
      console.warn(`Модель ${model} не ответила:`, error instanceof Error ? error.message : error)
      failure = error
    }
  }
  throw failure
}

export class GuardError extends Error {
  constructor(public problems: string[]) {
    super(problems.join('; '))
  }
}

import type { Explanation } from '../core/types.js'
import type { Facts } from './facts.js'
import { findProblems } from './guard.js'
import { retryPrompt, SYSTEM_PROMPT, userPrompt } from './prompt.js'

export interface ModelConfig {
  /** Адрес любого API в формате OpenAI, без /chat/completions на конце. */
  baseUrl: string
  apiKey: string
  model: string
}

type Message = { role: 'system' | 'user' | 'assistant'; content: string }

async function ask(config: ModelConfig, messages: Message[]): Promise<string> {
  const response = await fetch(`${config.baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` },
    body: JSON.stringify({
      model: config.model,
      messages,
      temperature: 0.2,
      // С рассуждениями бесплатные модели не успевают ответить за 25 секунд. Поле понимает только OpenRouter.
      ...(config.baseUrl.includes('openrouter.ai') && { reasoning: { enabled: false } }),
    }),
    signal: AbortSignal.timeout(25_000),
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
export async function explainWithModel(facts: Facts, config: ModelConfig): Promise<Explanation> {
  const messages: Message[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: userPrompt(facts) },
  ]
  let problems: string[] = []

  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await ask(config, messages)
    const answer = parseJson(text)
    problems = findProblems(answer, facts)
    if (problems.length === 0) return answer as Explanation
    messages.push({ role: 'assistant', content: text }, { role: 'user', content: retryPrompt(problems) })
  }
  throw new GuardError(problems)
}

export class GuardError extends Error {
  constructor(public problems: string[]) {
    super(problems.join('; '))
  }
}

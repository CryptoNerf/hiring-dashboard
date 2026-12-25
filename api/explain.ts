import { explainWithModel, GuardError, type ModelConfig } from '../src/ai/explain.js'
import { buildFacts } from '../src/ai/facts.js'
import { explainByRules } from '../src/ai/rules.js'
import { diagnose } from '../src/core/diagnose.js'
import type { Explanation } from '../src/core/types.js'
import { applyEdits, readEdits } from '../src/core/edits.js'
import { buildDataset } from '../src/data/generate.js'

/**
 * Живой ИИ. Ключ к модели хранится только здесь, на сервере.
 * Браузер присылает номер вакансии и числа из песочницы, но не текст запроса:
 * так чужой человек не сможет тратить ключ на свои вопросы.
 */
export const maxDuration = 60

const dataset = buildDataset()
const cache = new Map<string, Explanation>()

/** Простая защита от перерасхода. Живёт в памяти одного экземпляра, для продукта нужна общая база. */
const LIMIT_PER_HOUR = 30
const calls = new Map<string, number[]>()

function overLimit(ip: string): boolean {
  const hourAgo = Date.now() - 3_600_000
  const recent = (calls.get(ip) ?? []).filter((time) => time > hourAgo)
  recent.push(Date.now())
  calls.set(ip, recent)
  return recent.length > LIMIT_PER_HOUR
}

function modelConfig(): ModelConfig | null {
  const { AI_BASE_URL: baseUrl, AI_API_KEY: apiKey, AI_MODEL: model } = process.env
  return baseUrl && apiKey && model ? { baseUrl, apiKey, model } : null
}

const json = (body: unknown, status = 200) => Response.json(body, { status })

/** Подключён ли живой ИИ. По ответу сайт решает, показывать ли кнопку. */
export function GET(): Response {
  const config = modelConfig()
  return json({ enabled: config !== null, model: config?.model ?? null })
}

export async function POST(request: Request): Promise<Response> {
  const config = modelConfig()
  if (!config) return json({ error: 'Живой ИИ не подключён' }, 503)

  const body = (await request.json().catch(() => null)) as { vacancyId?: unknown; edits?: unknown } | null
  const original = dataset.vacancies.find((v) => v.id === body?.vacancyId)
  if (!original) return json({ error: 'Такой вакансии нет' }, 404)

  const edits = readEdits(body?.edits)
  const key = JSON.stringify([original.id, edits])
  const cached = cache.get(key)
  if (cached) return json({ explanation: cached, model: config.model })

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown'
  if (overLimit(ip)) return json({ error: 'Слишком много запросов. Попробуйте через час.' }, 429)

  const vacancy = applyEdits(original, edits)
  const similar = dataset.market.filter((v) => v.segment === vacancy.segment).length
  const diagnosis = diagnose(vacancy, dataset.market)
  const facts = buildFacts(vacancy, diagnosis, similar)

  try {
    const answer = await explainWithModel(facts, config)
    // Причина не найдена: заголовок берём из кода, чтобы догадка модели не выглядела выводом.
    const unknownCause = diagnosis.status === 'problem' && diagnosis.causes.length === 0
    const explanation = unknownCause ? { ...answer, headline: explainByRules(vacancy, diagnosis).headline } : answer
    cache.set(key, explanation)
    return json({ explanation, model: config.model })
  } catch (error) {
    if (error instanceof GuardError) {
      console.warn('Ответ модели отклонён:', error.problems)
      return json({ error: 'ИИ дважды ошибся в данных, поэтому его ответ не показан.' }, 422)
    }
    console.error(error)
    return json({ error: 'ИИ сейчас не отвечает.' }, 502)
  }
}

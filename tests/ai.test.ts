import { afterEach, describe, expect, it, vi } from 'vitest'
import { POST } from '../api/explain.js'
import { explainWithModel, GuardError } from '../src/ai/explain.js'
import { buildFacts } from '../src/ai/facts.js'
import { findProblems, numbersIn } from '../src/ai/guard.js'
import { SYSTEM_PROMPT } from '../src/ai/prompt.js'
import { explainByRules } from '../src/ai/rules.js'
import { SAVED } from '../src/ai/saved.js'
import { diagnose } from '../src/core/diagnose.js'
import { buildDataset } from '../src/data/generate.js'

const { vacancies, market } = buildDataset()
const factsOf = (id: string) => {
  const v = vacancies.find((x) => x.id === id)!
  return buildFacts(v, diagnose(v, market), 40)
}
const good = SAVED['data-analyst']
const NEED_GUESS = 'Причина в данных не найдена, поэтому нужна догадка в поле hypothesis'

describe('Проверка ответов ИИ', () => {
  it('узнаёт одно и то же число в разной записи', () => {
    expect(numbersIn('1\u00a0913 просмотров, 4,5% и 85')).toEqual(['1913', '4.5', '85'])
  })

  it.each(vacancies.map((v) => v.id))('сохранённое объяснение %s опирается только на данные', (id) => {
    expect(findProblems(SAVED[id], factsOf(id))).toEqual([])
    expect(SAVED[id].reviewTopics).toHaveLength(vacancies.find((v) => v.id === id)!.reviews.length)
  })

  it.each(vacancies.map((v) => v.id))('шаблон без ИИ для %s тоже проходит проверку', (id) => {
    const v = vacancies.find((x) => x.id === id)!
    // Шаблон догадок не строит. Догадка обязательна только для ИИ и только там, где причина не найдена.
    expect(findProblems(explainByRules(v, diagnose(v, market)), factsOf(id))).toEqual(id === 'content-marketer' ? [NEED_GUESS] : [])
  })

  it('ловит выдуманное число', () => {
    const bad = { ...good, why: 'После правки откликов станет на 64% больше.' }
    expect(findProblems(bad, factsOf('data-analyst'))).toEqual(['Чисел нет в данных: 64'])
  })

  it('требует догадку, если проблема есть, а причина не найдена', () => {
    const noGuess = { ...SAVED['content-marketer'], hypothesis: null }
    expect(findProblems(noGuess, factsOf('content-marketer'))).toEqual([NEED_GUESS])
    // Причина найдена или проблемы нет: догадка не нужна.
    expect(findProblems({ ...good, hypothesis: null }, factsOf('data-analyst'))).toEqual([])
    expect(findProblems({ ...SAVED['java-backend'], hypothesis: null }, factsOf('java-backend'))).toEqual([])
  })

  it('ловит неполный ответ и чужой отзыв', () => {
    expect(findProblems({}, factsOf('data-analyst')).length).toBeGreaterThan(0)
    const foreign = { ...good, reviewTopics: [{ id: 'go-backend-1', topic: 'Зарплата' }] }
    expect(findProblems(foreign, factsOf('data-analyst'))).toHaveLength(1)
  })
})

describe('Что получает ИИ', () => {
  it.each(vacancies.map((v) => v.id))('%s: все четыре фактора и причины отказов', (id) => {
    const facts = factsOf(id)
    const v = vacancies.find((x) => x.id === id)!
    expect(facts.проверенные_факторы).toHaveLength(4)
    expect(facts.почему_вы_отказывали_откликнувшимся.map((r) => r.причина)).toEqual(v.rejections.map((r) => r.reason))
  })

  it('оценка факторов совпадает с выводом кода', () => {
    const rating = (id: string) => factsOf(id).проверенные_факторы.map((f) => f.оценка)
    expect(rating('data-analyst')).toEqual(['заметно хуже обычного', 'заметно хуже обычного', 'в норме', 'в норме'])
    expect(rating('content-marketer')).toEqual(['в норме', 'в норме', 'в норме', 'в норме'])
  })

  it('про удалёнку пишет «не указан», а не «нет»', () => {
    const text = JSON.stringify(factsOf('data-analyst'))
    expect(text).toContain('формат работы в тексте не указан')
    expect(text).not.toContain('нет удалёнки')
    expect(text).toContain('удалёнка или гибрид есть у 85%')
    expect(JSON.stringify(factsOf('content-marketer'))).not.toContain('формат работы в тексте не указан')
    expect(SYSTEM_PROMPT).toContain('Нельзя утверждать, что удалёнки нет')
  })

  it('плохой фактор с другого этапа не выдаётся за причину', () => {
    const v = { ...vacancies.find((x) => x.id === 'data-analyst')!, replyDays: 9 }
    const reply = buildFacts(v, diagnose(v, market), 40).проверенные_факторы[2]
    expect(reply.оценка).toBe('хуже обычного, но к слабому этапу не относится')
  })
})

describe('Запрос к модели', () => {
  afterEach(() => vi.unstubAllGlobals())
  const config = { baseUrl: 'https://model.test/v1/', apiKey: 'key', model: 'test' }
  const reply = (content: string) => Response.json({ choices: [{ message: { content } }] })

  it('даёт исправиться, если первый ответ с выдуманным числом', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(reply(JSON.stringify({ ...good, why: 'Рост на 64%.' })))
      .mockResolvedValueOnce(reply('Вот JSON:\n```json\n' + JSON.stringify(good) + '\n```'))
    vi.stubGlobal('fetch', fetchMock)
    await expect(explainWithModel(factsOf('data-analyst'), config)).resolves.toEqual(good)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[0][0]).toBe('https://model.test/v1/chat/completions')
    expect(fetchMock.mock.calls[1][1].body).toContain('Чисел нет в данных: 64')
  })

  it('после двух ошибок ничего не показывает', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => reply('не знаю')))
    await expect(explainWithModel(factsOf('data-analyst'), config)).rejects.toBeInstanceOf(GuardError)
  })
})

describe('Заголовок живого ответа', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })
  const ask = async (id: string, headline: string) => {
    vi.stubEnv('AI_BASE_URL', 'https://model.test/v1')
    vi.stubEnv('AI_API_KEY', 'key')
    vi.stubEnv('AI_MODEL', 'test')
    const content = JSON.stringify({ ...SAVED[id], headline })
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ choices: [{ message: { content } }] })))
    const response = await POST(new Request('http://localhost/api/explain', { method: 'POST', body: JSON.stringify({ vacancyId: id }) }))
    return ((await response.json()) as { explanation: { headline: string } }).explanation.headline
  }

  it('берётся из кода, если причина не найдена', async () => {
    expect(await ask('content-marketer', 'Людей отпугивает график')).toBe('Много смотрят, мало откликаются, но по цифрам причину не видно')
  })

  it('остаётся от модели, если причина найдена', async () => {
    expect(await ask('data-analyst', 'Заголовок модели')).toBe('Заголовок модели')
  })
})

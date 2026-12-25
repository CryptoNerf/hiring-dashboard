import { afterEach, describe, expect, it, vi } from 'vitest'
import { explainWithModel, GuardError } from '../src/ai/explain.js'
import { buildFacts } from '../src/ai/facts.js'
import { findProblems, numbersIn } from '../src/ai/guard.js'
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
    expect(findProblems(explainByRules(v, diagnose(v, market)), factsOf(id))).toEqual([])
  })

  it('ловит выдуманное число', () => {
    const bad = { ...good, why: 'После правки откликов станет на 64% больше.' }
    expect(findProblems(bad, factsOf('data-analyst'))).toEqual(['Чисел нет в данных: 64'])
  })

  it('ловит неполный ответ и чужой отзыв', () => {
    expect(findProblems({}, factsOf('data-analyst')).length).toBeGreaterThan(0)
    const foreign = { ...good, reviewTopics: [{ id: 'go-backend-1', topic: 'Зарплата' }] }
    expect(findProblems(foreign, factsOf('data-analyst'))).toHaveLength(1)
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

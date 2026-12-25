import { describe, expect, it } from 'vitest'
import { explainByRules } from '../src/ai/rules.js'
import { diagnose } from '../src/core/diagnose.js'
import { applyEdits, readEdits } from '../src/core/edits.js'
import { chanceOfAtMost, median } from '../src/core/stats.js'
import { buildDataset } from '../src/data/generate.js'
import { SCENARIOS } from '../src/data/scenarios.js'

const { vacancies, market } = buildDataset()

describe('Диагностика', () => {
  it.each(SCENARIOS.map((s, i) => [s.title, i] as const))('%s: находит заложенную причину', (_title, i) => {
    const { truth } = SCENARIOS[i]
    const found = diagnose(vacancies[i], market)
    expect(found.status).toBe(truth.status)
    expect(found.bottleneck?.stage).toBe(truth.stage)
    expect(found.causes.map((c) => c.id).sort()).toEqual([...(truth.causes ?? [])].sort())
  })

  it('одинаковое зерно даёт одинаковые данные', () => {
    expect(buildDataset()).toEqual({ vacancies, market })
  })

  it('если исправить цифры, проблема исчезает', () => {
    const analyst = vacancies.find((v) => v.id === 'data-analyst')!
    const fixed = applyEdits(analyst, { applications: 90, invitations: 21, withdrawn: 3 })
    const found = diagnose(fixed, market)
    expect(found.status).toBe('ok')
    // Но 52 дня вместо 24 всё равно много, и дашборд не должен говорить «всё в норме».
    expect(found.overdue).toBe(true)
    expect(explainByRules(fixed, found).headline).toContain('слабого этапа нет')
  })
})

describe('Статистика', () => {
  it('считает хвост биномиального распределения', () => {
    expect(chanceOfAtMost(0, 3, 0.5)).toBeCloseTo(0.125)
    expect(chanceOfAtMost(1, 3, 0.5)).toBeCloseTo(0.5)
    expect(chanceOfAtMost(3, 3, 0.5)).toBe(1)
    expect(chanceOfAtMost(37, 1913, 0.045)).toBeLessThan(1e-6)
  })
  it('считает медиану', () => {
    expect(median([3, 1, 2])).toBe(2)
    expect(median([4, 1, 2, 3])).toBe(2.5)
  })
})

describe('Данные из браузера', () => {
  it('пропускает только известные поля и разумные числа', () => {
    expect(readEdits({ views: 1e9, steps: -4, id: 'x', text: 'взлом', remoteInText: true })).toEqual({
      views: 20_000, steps: 0, remoteInText: true,
    })
    expect(readEdits('строка')).toEqual({})
  })
  it('не даёт воронке расширяться', () => {
    const v = applyEdits(vacancies[0], { views: 10, applications: 50, invitations: 90, withdrawn: 99, offers: 5 })
    expect([v.applications, v.invitations, v.withdrawn, v.offers]).toEqual([10, 10, 10, 0])
  })
})

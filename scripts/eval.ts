/**
 * Проверка логики на данных с известным ответом.
 * В каждую вакансию причина заложена заранее (src/data/scenarios.ts). Скрипт пересоздаёт
 * всю компанию и рынок с разными зёрнами и считает, как часто дашборд находит правильный ответ.
 */
import { diagnose } from '../src/core/diagnose.js'
import { buildDataset } from '../src/data/generate.js'
import { SCENARIOS } from '../src/data/scenarios.js'
import { SEGMENTS } from '../src/data/segments.js'
import type { Vacancy } from '../src/core/types.js'

const RUNS = Number(process.argv[2] ?? 300)

/** Обычные чужие вакансии: у них ничего не сломано, но доли гуляют, как в жизни. */
let ordinary = 0
let falseAlarms = 0
const blank = { id: '', city: '', closed: false, text: '', offeredSalary: null, rejections: [], reviews: [] }

const perVacancy = SCENARIOS.map((s) => ({ scenario: s, status: 0, stage: 0, causes: 0 }))

for (let seed = 1; seed <= RUNS; seed++) {
  const { vacancies, market } = buildDataset(seed)
  vacancies.forEach((vacancy, i) => {
    const { truth } = SCENARIOS[i]
    const found = diagnose(vacancy, market)
    if (found.status === truth.status) perVacancy[i].status++
    const sameStage = found.bottleneck?.stage === truth.stage
    if (sameStage) perVacancy[i].stage++
    const expected = [...(truth.causes ?? [])].sort().join()
    if (sameStage && found.causes.map((c) => c.id).sort().join() === expected) perVacancy[i].causes++
  })
  for (const numbers of market) {
    const vacancy: Vacancy = { ...blank, ...numbers, title: SEGMENTS[numbers.segment].searchWords.join(' ') }
    const found = diagnose(vacancy, market)
    if (found.status === 'early') continue
    ordinary++
    if (found.status === 'problem') falseAlarms++
  }
}

const share = (n: number, total: number) => `${((n / total) * 100).toFixed(1)}%`

console.log(`${RUNS} прогонов, ${SCENARIOS.length} вакансий в каждом\n`)
console.table(
  Object.fromEntries(
    perVacancy.map((r) => [
      r.scenario.title,
      { статус: share(r.status, RUNS), этап: share(r.stage, RUNS), причины: share(r.causes, RUNS) },
    ]),
  ),
)

const problems = perVacancy.filter((r) => r.scenario.truth.status === 'problem')
const sum = (key: 'stage' | 'causes') => problems.reduce((s, r) => s + r[key], 0)

console.log('Нашёл сломанный этап:               ', share(sum('stage'), problems.length * RUNS))
console.log('Верно назвал этап и все причины:    ', share(sum('causes'), problems.length * RUNS))
console.log('Ложная тревога на обычных вакансиях:', share(falseAlarms, ordinary), `(${ordinary} вакансий)`)

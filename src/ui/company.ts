import { SAVED } from '../ai/saved.js'
import { diagnose } from '../core/diagnose.js'
import type { Diagnosis, Explanation, Vacancy } from '../core/types.js'
import { buildDataset } from '../data/generate.js'

export const { vacancies, market } = buildDataset()

export interface Row {
  vacancy: Vacancy
  diagnosis: Diagnosis
  explanation: Explanation
}

/** Все вакансии с диагнозом: сначала те, где потери больше и срок уже прошёл. */
export const rows: Row[] = vacancies
  .map((vacancy) => ({ vacancy, diagnosis: diagnose(vacancy, market), explanation: SAVED[vacancy.id] }))
  .sort((a, b) => b.diagnosis.priority - a.diagnosis.priority)

export const similarTo = (v: Vacancy) => market.filter((m) => m.segment === v.segment).length

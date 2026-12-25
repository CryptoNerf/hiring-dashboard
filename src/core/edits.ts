import type { Vacancy } from './types.js'

/** Что можно поменять в песочнице, чтобы проверить логику на своих числах. */
export interface Edits {
  views?: number
  applications?: number
  invitations?: number
  withdrawn?: number
  offers?: number
  accepted?: number
  salaryFrom?: number
  salaryTo?: number
  replyDays?: number
  steps?: number
  remoteInText?: boolean
}

export type NumberField = Exclude<keyof Edits, 'remoteInText'>

export const EDIT_FIELDS: { key: NumberField; label: string; max: number }[] = [
  { key: 'views', label: 'Просмотры', max: 20_000 },
  { key: 'applications', label: 'Отклики', max: 5_000 },
  { key: 'invitations', label: 'Приглашения', max: 1_000 },
  { key: 'withdrawn', label: 'Из них ушли сами', max: 1_000 },
  { key: 'offers', label: 'Офферы', max: 100 },
  { key: 'accepted', label: 'Приняли оффер', max: 100 },
  { key: 'salaryFrom', label: 'Вилка от, тыс. ₽', max: 1_000 },
  { key: 'salaryTo', label: 'Вилка до, тыс. ₽', max: 1_000 },
  { key: 'replyDays', label: 'Первый ответ, дней', max: 60 },
  { key: 'steps', label: 'Этапов отбора', max: 15 },
]

/** Приводит число к разумному: в пределах поля, целое, а срок ответа с точностью до половины дня. */
export function cleanNumber(key: NumberField, value: number): number {
  const { max } = EDIT_FIELDS.find((f) => f.key === key)!
  const step = key === 'replyDays' ? 0.5 : 1
  return Math.min(max, Math.max(0, Math.round(value / step) * step))
}

/** Разбирает данные из браузера: пропускает только известные поля и разумные числа. */
export function readEdits(raw: unknown): Edits {
  if (typeof raw !== 'object' || raw === null) return {}
  const source = raw as Record<string, unknown>
  const edits: Edits = {}
  for (const { key } of EDIT_FIELDS) {
    const value = source[key]
    if (typeof value === 'number' && Number.isFinite(value)) edits[key] = cleanNumber(key, value)
  }
  if (typeof source.remoteInText === 'boolean') edits.remoteInText = source.remoteInText
  return edits
}

/** Применяет правки и следит, чтобы воронка не расширялась: откликов не больше просмотров и так далее. */
export function applyEdits(vacancy: Vacancy, edits: Edits): Vacancy {
  const v = { ...vacancy, ...edits }
  v.applications = Math.min(v.applications, v.views)
  v.invitations = Math.min(v.invitations, v.applications)
  v.withdrawn = Math.min(v.withdrawn, v.invitations)
  v.offers = Math.min(v.offers, v.invitations - v.withdrawn)
  v.accepted = Math.min(v.accepted, v.offers)
  v.salaryTo = Math.max(v.salaryFrom, v.salaryTo)
  return v
}

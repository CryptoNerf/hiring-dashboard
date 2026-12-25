import type { Explanation, ReviewTopic } from '../core/types.js'
import type { Facts } from './facts.js'

export const REVIEW_TOPICS: ReviewTopic[] = [
  'Зарплата', 'Формат работы', 'Долгий ответ', 'Много этапов', 'Оффер не совпал с обещанием',
  'Требования', 'Условия работы', 'Общение', 'Хвалят', 'Другое',
]

/** Все числа из текста в одном виде: «1 913» и «1913» совпадут, «4,5» и «4.5» тоже. */
export function numbersIn(text: string): string[] {
  const found = text.match(/\d{1,3}(?:[\s\u00a0\u202f]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?/g) ?? []
  return found.map((n) => n.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.'))
}

/** Слова не на русском: английские и на любом другом языке, например «closer» или «不明». */
export function foreignWordsIn(text: string): string[] {
  const latin = text.match(/\p{Script=Latin}+/gu) ?? []
  const other = text.match(/(?:(?![\p{Script=Cyrillic}\p{Script=Latin}])\p{L})+/gu) ?? []
  return [...latin, ...other].map((word) => word.toLowerCase())
}

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''

/**
 * Проверяет ответ модели до показа. Возвращает список ошибок, пустой список значит «можно показывать».
 * Главное правило: в тексте не может быть числа, которого нет в данных.
 * То же с иностранными словами: SQL из вакансии можно, случайное английское слово нельзя.
 */
export function findProblems(answer: unknown, facts: Facts): string[] {
  if (typeof answer !== 'object' || answer === null) return ['Ответ не объект JSON']
  const a = answer as Partial<Explanation>
  const problems: string[] = []

  for (const field of ['headline', 'why', 'caveat'] as const) {
    if (!isText(a[field])) problems.push(`Поле ${field} пустое`)
  }
  if (!Array.isArray(a.actions) || a.actions.length < 1 || a.actions.length > 3) {
    problems.push('Нужно от 1 до 3 действий')
  } else if (!a.actions.every((x) => isText(x?.title) && isText(x?.how))) {
    problems.push('У действия нет title или how')
  }
  if (a.ready != null && !(isText(a.ready.label) && isText(a.ready.text))) problems.push('Поле ready заполнено не полностью')
  if (a.hypothesis != null && !isText(a.hypothesis)) problems.push('Поле hypothesis должно быть строкой или null')

  const reviewIds = new Set(facts.отзывы.map((r) => r.id))
  if (!Array.isArray(a.reviewTopics)) problems.push('Нет списка reviewTopics')
  else if (!a.reviewTopics.every((t) => reviewIds.has(t?.id) && REVIEW_TOPICS.includes(t?.topic))) {
    problems.push('В reviewTopics чужой отзыв или неизвестная тема')
  }
  if (problems.length > 0) return problems

  // Проблема есть, а причины в цифрах нет: догадка обязана стоять в своём поле, где она подписана как догадка.
  if (facts.вывод.статус === 'есть проблема' && facts.вывод.причины.length === 0 && !isText(a.hypothesis)) {
    problems.push('Причина в данных не найдена, поэтому нужна догадка в поле hypothesis')
  }

  // Номера в id отзывов числами из данных не считаем.
  const { отзывы, ...rest } = facts
  const source = JSON.stringify(rest) + ' ' + отзывы.map((r) => r.text).join(' ')
  const known = new Set(numbersIn(source))
  const shown = [a.headline, a.why, a.caveat, a.hypothesis, a.ready?.label, a.ready?.text, ...a.actions!.flatMap((x) => [x.title, x.how])]
  const text = shown.filter(Boolean).join(' ')
  const invented = [...new Set(numbersIn(text).filter((n) => !known.has(n)))]
  if (invented.length > 0) problems.push(`Чисел нет в данных: ${invented.join(', ')}`)

  const knownWords = new Set(foreignWordsIn(source))
  const foreign = [...new Set(foreignWordsIn(text).filter((word) => !knownWords.has(word)))]
  if (foreign.length > 0) problems.push(`Пиши по-русски, этих слов нет в данных: ${foreign.join(', ')}`)

  return problems
}

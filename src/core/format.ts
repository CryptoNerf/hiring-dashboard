const whole = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
const oneDigit = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 })

export const num = (value: number) => (Math.abs(value) < 10 ? oneDigit : whole).format(value)
export const int = (value: number) => whole.format(value)

/** Доля в процентах: 0,046 превращается в «4,6%», 0,24 в «24%». */
export const pct = (share: number) => `${num(share * 100)}%`

/** «Из 1 отклика», но «из 9 откликов». */
export const outOf = (n: number, one: string, many: string) =>
  n % 10 === 1 && n % 100 !== 11 ? one : many

/** Оценка на глаз не должна выглядеть точной: 1 156 превращается в 1 200. */
export const roughly = (n: number) => {
  if (n < 100) return Math.round(n)
  const step = 10 ** (Math.floor(Math.log10(n)) - 1)
  return Math.round(n / step) * step
}

/** plural(3, 'день', 'дня', 'дней') вернёт «дня». Для дробей всегда вторая форма: 2,5 дня. */
export function plural(n: number, one: string, few: string, many: string): string {
  if (!Number.isInteger(n)) return few
  const tens = Math.abs(n) % 100
  const units = tens % 10
  if (tens > 10 && tens < 20) return many
  if (units === 1) return one
  if (units > 1 && units < 5) return few
  return many
}

// Неразрывный пробел держит число и слово на одной строке.
export const days = (n: number) => `${num(n)}\u00a0${plural(n, 'день', 'дня', 'дней')}`
export const steps = (n: number) => `${num(n)}\u00a0${plural(n, 'этап', 'этапа', 'этапов')}`
export const money = (thousands: number) => `${int(thousands)}\u00a0тыс.\u00a0₽`
export const range = (from: number, to: number) => `${int(from)}–${int(to)}\u00a0тыс.\u00a0₽`

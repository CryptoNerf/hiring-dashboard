export function median(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

/**
 * Вероятность, что из n человек дальше пройдут k или меньше, если обычная доля равна p.
 * Маленькое значение: на случайность уже не похоже.
 */
export function chanceOfAtMost(k: number, n: number, p: number): number {
  if (n === 0 || k >= n) return 1
  if (p <= 0) return 1
  if (p >= 1) return 0
  // Считаем через логарифмы: при тысячах просмотров обычное произведение обнуляется.
  let logTerm = n * Math.log(1 - p)
  let sum = Math.exp(logTerm)
  for (let i = 1; i <= k; i++) {
    logTerm += Math.log((n - i + 1) / i) + Math.log(p / (1 - p))
    sum += Math.exp(logTerm)
  }
  return Math.min(1, sum)
}

/** Доля значений, которые не больше данного. */
export function shareAtMost(value: number, values: number[]): number {
  if (values.length === 0) return 1
  return values.filter((v) => v <= value).length / values.length
}

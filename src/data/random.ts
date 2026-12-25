/** Генератор случайных чисел с зерном: одно зерно всегда даёт одни и те же данные. */
export function createRandom(seed: number) {
  let state = seed >>> 0

  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  /** Нормальное распределение (Бокс - Мюллер). */
  const normal = (mean: number, sd: number) =>
    mean + sd * Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next())

  /** Значение вокруг среднего с относительным разбросом. */
  const around = (mean: number, spread: number) => mean * Math.exp(normal(0, spread))

  /** Сколько из n человек дошли дальше, если доля дошедших p. */
  const binomial = (n: number, p: number) => {
    let hits = 0
    for (let i = 0; i < n; i++) if (next() < p) hits++
    return hits
  }

  return { next, normal, around, binomial }
}

export type Random = ReturnType<typeof createRandom>

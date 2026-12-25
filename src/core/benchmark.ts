import type { Segment, VacancyNumbers } from './types.js'
import { median } from './stats.js'

/** «Обычно»: медианы по похожим вакансиям других компаний. */
export interface Benchmark {
  size: number
  viewsPerDay: number
  viewsPerDayAll: number[]
  apply: number
  invite: number
  stay: number
  accept: number
  salary: number
  remoteShare: number
  replyDays: number
  steps: number
  daysToClose: number
}

export function buildBenchmark(market: VacancyNumbers[], segment: Segment): Benchmark {
  const similar = market.filter((v) => v.segment === segment)
  const mid = (pick: (v: VacancyNumbers) => number) => median(similar.map(pick))
  const viewsPerDayAll = similar.map((v) => v.views / v.daysOpen)

  // Приглашений и офферов у одной вакансии мало, поэтому эти доли считаем по всем похожим сразу.
  const total = (pick: (v: VacancyNumbers) => number) => similar.reduce((sum, v) => sum + pick(v), 0)
  const invited = total((v) => v.invitations)

  return {
    size: similar.length,
    viewsPerDay: median(viewsPerDayAll),
    viewsPerDayAll,
    apply: mid((v) => v.applications / v.views),
    invite: total((v) => v.invitations) / total((v) => v.applications),
    stay: (invited - total((v) => v.withdrawn)) / invited,
    accept: total((v) => v.accepted) / total((v) => v.offers),
    salary: mid((v) => (v.salaryFrom + v.salaryTo) / 2),
    remoteShare: similar.filter((v) => v.remoteInText).length / similar.length,
    replyDays: mid((v) => v.replyDays),
    steps: mid((v) => v.steps),
    daysToClose: Math.round(mid((v) => v.daysOpen)),
  }
}

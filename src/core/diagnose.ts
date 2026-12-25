import { buildBenchmark, type Benchmark } from './benchmark.js'
import { checkFactors, findCauses } from './causes.js'
import { chanceOfAtMost, shareAtMost } from './stats.js'
import type { Diagnosis, Stage, StageResult, Vacancy, VacancyNumbers } from './types.js'

/** Этап считаем сломанным, если он хуже обычного минимум на 40% и это не похоже на случайность. */
const MAX_RATIO = 0.6
const MAX_CHANCE = 0.01
/** В первую неделю вакансию не судим. */
const EARLY_DAYS = 7

function judge(stage: Stage, passed: number, total: number, usual: number): StageResult {
  const rate = total === 0 ? 0 : passed / total
  const ratio = usual === 0 ? 1 : rate / usual
  const pValue = chanceOfAtMost(passed, total, usual)
  // Если даже ноль прошедших ещё можно списать на случай, людей на этапе слишком мало.
  const canJudge = chanceOfAtMost(0, total, usual) <= MAX_CHANCE && total > 0
  const looksBad = ratio <= MAX_RATIO
  const broken = canJudge && looksBad && pValue <= MAX_CHANCE
  return {
    stage, rate, usual, ratio, pValue,
    // Выглядит плохо, но может быть случайностью: честнее сказать «мало данных», чем «в норме».
    status: broken ? 'broken' : !canJudge || looksBad ? 'few' : 'ok',
    lost: Math.max(0, Math.round(total * usual - passed)),
  }
}

function judgeViews(v: Vacancy, usual: Benchmark): StageResult {
  const rate = v.views / v.daysOpen
  const ratio = rate / usual.viewsPerDay
  // Просмотры не доля, поэтому смотрим, какое место вакансия занимает среди похожих.
  const pValue = shareAtMost(rate, usual.viewsPerDayAll)
  return {
    stage: 'view', rate, ratio, pValue,
    usual: usual.viewsPerDay,
    status: ratio <= MAX_RATIO && pValue <= 0.05 ? 'broken' : 'ok',
    lost: Math.max(0, Math.round((usual.viewsPerDay - rate) * v.daysOpen)),
  }
}

export function diagnose(v: Vacancy, market: VacancyNumbers[]): Diagnosis {
  const usual = buildBenchmark(market, v.segment)
  const stages: StageResult[] = [
    judgeViews(v, usual),
    judge('apply', v.applications, v.views, usual.apply),
    judge('invite', v.invitations, v.applications, usual.invite),
    judge('stay', v.invitations - v.withdrawn, v.invitations, usual.stay),
    judge('accept', v.accepted, v.offers, usual.accept),
  ]

  // Число нанятых равно произведению долей. Поэтому больше всего даёт починка этапа,
  // который сильнее других отстал от обычного.
  const broken = stages.filter((s) => s.status === 'broken').sort((a, b) => a.ratio - b.ratio)
  const early = v.daysOpen < EARLY_DAYS && !v.closed
  const bottleneck = early || v.closed ? null : (broken[0] ?? null)
  const causes = bottleneck ? findCauses(v, usual, bottleneck.stage) : []

  const lateness = v.daysOpen / usual.daysToClose
  return {
    status: bottleneck ? 'problem' : early ? 'early' : 'ok',
    stages,
    bottleneck,
    causes,
    factors: checkFactors(v, usual),
    confidence: causes.length === 0 ? 'low' : bottleneck!.pValue < 0.001 ? 'high' : 'medium',
    usualDaysToClose: usual.daysToClose,
    overdue: !v.closed && lateness > 1.5,
    priority: bottleneck ? (1 - bottleneck.ratio) * Math.min(3, Math.max(0.5, lateness)) : 0,
  }
}

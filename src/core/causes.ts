import { SEGMENTS } from '../data/segments.js'
import type { Benchmark } from './benchmark.js'
import { days, int, money, pct, range, steps } from './format.js'
import type { Cause, CauseId, Factor, FactorId, Stage, Vacancy } from './types.js'

/** Какой этап может испортить каждая причина. Зарплата не объяснит, почему вакансию не видят. */
const STAGES_OF: Record<CauseId, Stage[]> = {
  title: ['view'],
  salary: ['apply'],
  remote: ['apply'],
  mismatch: ['invite'],
  slowReply: ['stay'],
  manySteps: ['stay'],
  offerBelowRange: ['accept'],
}

/** Как показать фактор: у вас и обычно. Нужно и для причин, и для факторов в норме. */
const FACTORS: Record<FactorId, (v: Vacancy, usual: Benchmark) => Pick<Cause, 'label' | 'yours' | 'usual'>> = {
  salary: (v, usual) => ({
    label: 'Середина вилки',
    yours: money((v.salaryFrom + v.salaryTo) / 2),
    usual: money(usual.salary),
  }),
  remote: (v, usual) => ({
    label: 'Удалёнка или гибрид в тексте',
    yours: v.remoteInText ? 'указаны' : 'не указаны',
    usual: `есть у ${pct(usual.remoteShare)}`,
  }),
  slowReply: (v, usual) => ({
    label: 'Первый ответ кандидату',
    yours: days(v.replyDays),
    usual: days(usual.replyDays),
  }),
  manySteps: (v, usual) => ({
    label: 'Этапов отбора',
    yours: int(v.steps),
    usual: int(usual.steps),
  }),
}

/** Каждое правило сравнивает один факт с похожими вакансиями и молчит, если отличие небольшое. */
const RULES: Record<CauseId, (v: Vacancy, usual: Benchmark) => Omit<Cause, 'id'> | null> = {
  salary: (v, usual) => {
    const gap = 1 - (v.salaryFrom + v.salaryTo) / 2 / usual.salary
    if (gap < 0.1) return null
    return {
      short: `вилка на ${pct(gap)} ниже рынка`,
      ...FACTORS.salary(v, usual),
      strength: gap / 0.1,
    }
  },

  remote: (v, usual) => {
    if (v.remoteInText || usual.remoteShare < 0.5) return null
    return {
      short: 'в тексте нет удалёнки',
      ...FACTORS.remote(v, usual),
      strength: usual.remoteShare,
    }
  },

  title: (v) => {
    const words = SEGMENTS[v.segment].searchWords
    const title = v.title.toLowerCase()
    if (words.some((word) => title.includes(word))) return null
    return {
      short: 'в названии нет слов, по которым ищут работу',
      label: 'Слова из поиска в названии',
      yours: 'нет',
      usual: words.map((word) => `«${word}…»`).join(' или '),
      strength: 1,
    }
  },

  mismatch: (v) => {
    const total = v.rejections.reduce((sum, r) => sum + r.count, 0)
    const top = [...v.rejections].sort((a, b) => b.count - a.count)[0]
    if (!top || total < 10 || top.count / total < 0.6) return null
    return {
      short: 'откликаются люди без нужного опыта',
      label: 'Главная причина ваших отказов',
      yours: `«${top.reason}»: ${int(top.count)} из ${int(total)}`,
      usual: 'нет одной главной причины',
      strength: top.count / total / 0.6,
    }
  },

  slowReply: (v, usual) => {
    if (v.replyDays < usual.replyDays * 2 || v.replyDays - usual.replyDays < 3) return null
    return {
      short: `первого ответа ждут ${days(v.replyDays)}`,
      ...FACTORS.slowReply(v, usual),
      strength: v.replyDays / usual.replyDays / 2,
    }
  },

  manySteps: (v, usual) => {
    if (v.steps - usual.steps < 2) return null
    return {
      short: `${steps(v.steps)} отбора`,
      ...FACTORS.manySteps(v, usual),
      strength: (v.steps - usual.steps) / 2,
    }
  },

  offerBelowRange: (v) => {
    if (v.offeredSalary === null || v.offeredSalary >= v.salaryFrom) return null
    return {
      short: 'в оффере меньше, чем в вакансии',
      label: 'Зарплата в офферах',
      yours: money(v.offeredSalary),
      usual: `в вакансии обещали ${range(v.salaryFrom, v.salaryTo)}`,
      strength: 1 + (v.salaryFrom - v.offeredSalary) / v.salaryFrom,
    }
  },
}

/** Все факторы с оценкой по тем же порогам, что и у причин. */
export function checkFactors(v: Vacancy, usual: Benchmark): Factor[] {
  return (Object.keys(FACTORS) as FactorId[]).map((id) => ({
    id,
    ...FACTORS[id](v, usual),
    ok: RULES[id](v, usual) === null,
  }))
}

export function findCauses(v: Vacancy, usual: Benchmark, stage: Stage): Cause[] {
  return (Object.keys(RULES) as CauseId[])
    .filter((id) => STAGES_OF[id].includes(stage))
    .flatMap((id) => {
      const found = RULES[id](v, usual)
      return found ? [{ id, ...found }] : []
    })
    .sort((a, b) => b.strength - a.strength)
}

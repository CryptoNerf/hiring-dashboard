import type { Dataset, Rejection, Segment, Vacancy, VacancyNumbers } from '../core/types.js'
import { createRandom, type Random } from './random.js'
import { SCENARIOS, type Scenario } from './scenarios.js'
import { SEGMENTS } from './segments.js'

/** Зерно демо-данных. Поменяйте число, и получится другая компания с теми же историями. */
export const DEMO_SEED = 2026

const MARKET_SIZE = 40

const roundTo5 = (value: number) => Math.round(value / 5) * 5

/** Есть ли в тексте вакансии удалёнка или гибрид. */
export const mentionsRemote = (text: string) => /удал[её]н|гибрид/i.test(text)

/** Чужая вакансия той же профессии. Из сорока таких складывается «обычно». */
function marketVacancy(segment: Segment, random: Random): VacancyNumbers {
  const p = SEGMENTS[segment]
  const daysOpen = Math.max(4, Math.round(random.around(p.daysToClose, 0.3)))
  const views = Math.round(random.around(p.viewsPerDay, 0.2) * daysOpen)
  const applications = random.binomial(views, random.around(p.apply, 0.15))
  const invitations = random.binomial(applications, Math.min(0.9, random.around(p.invite, 0.15)))
  const stayed = random.binomial(invitations, Math.min(0.98, random.around(p.stay, 0.06)))
  const offers = Math.max(1, random.binomial(stayed, p.offer))
  const salary = random.around(p.salary, 0.1)
  return {
    segment, daysOpen, views, applications, invitations,
    withdrawn: invitations - stayed,
    offers,
    accepted: random.binomial(offers, p.accept),
    salaryFrom: roundTo5(salary * 0.9),
    salaryTo: roundTo5(salary * 1.1),
    remoteInText: random.next() < p.remoteShare,
    replyDays: Math.max(0.5, Math.round(random.around(p.replyDays, 0.3) * 2) / 2),
    steps: Math.max(1, Math.round(random.normal(p.steps, 0.5))),
  }
}

function splitRejections(total: number, shares: Scenario['rejections'], random: Random): Rejection[] {
  const counts = shares.map(() => 0)
  for (let i = 0; i < total; i++) {
    let point = random.next()
    let index = shares.findIndex(([, share]) => (point -= share) < 0)
    if (index === -1) index = shares.length - 1
    counts[index]++
  }
  return shares.map(([reason], i) => ({ reason, count: counts[i] })).filter((r) => r.count > 0)
}

/** Вакансия демо-компании: обычные доли профессии, а сломанный этап хуже во столько раз, сколько задано. */
function companyVacancy(s: Scenario, random: Random): Vacancy {
  const p = SEGMENTS[s.segment]
  const factor = (stage: 'view' | 'apply' | 'invite' | 'stay') => s.break?.[stage] ?? 1

  const views = Math.round(random.around(p.viewsPerDay * factor('view'), 0.06) * s.daysOpen)
  const applications = random.binomial(views, p.apply * factor('apply'))
  const invitations = random.binomial(applications, p.invite * factor('invite'))
  const stayed = random.binomial(invitations, p.stay * factor('stay'))
  const offers = Math.min(stayed, s.offers ?? (s.daysOpen < 7 ? 0 : random.binomial(stayed, p.offer * 0.4)))

  return {
    id: s.id, title: s.title, city: s.city, segment: s.segment, closed: s.closed, text: s.text,
    daysOpen: s.daysOpen, views, applications, invitations,
    withdrawn: invitations - stayed,
    offers,
    // Вакансия открыта, значит, офферы никто не принял. Закрыта, значит, принял один человек.
    accepted: s.closed ? Math.min(1, offers) : 0,
    salaryFrom: s.salary[0],
    salaryTo: s.salary[1],
    remoteInText: mentionsRemote(s.text),
    replyDays: s.replyDays ?? p.replyDays,
    steps: s.steps ?? p.steps,
    offeredSalary: offers === 0 ? null : (s.offeredSalary ?? roundTo5((s.salary[0] + s.salary[1]) / 2)),
    rejections: splitRejections(applications - invitations, s.rejections, random),
    reviews: s.reviews.map((text, i) => ({ id: `${s.id}-${i + 1}`, text })),
  }
}

export function buildDataset(seed = DEMO_SEED): Dataset {
  const random = createRandom(seed)
  const market = (Object.keys(SEGMENTS) as Segment[]).flatMap((segment) =>
    Array.from({ length: MARKET_SIZE }, () => marketVacancy(segment, random)),
  )
  return { market, vacancies: SCENARIOS.map((s) => companyVacancy(s, random)) }
}

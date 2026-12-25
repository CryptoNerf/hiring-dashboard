import { days, int, outOf, pct, plural, roughly } from './format.js'
import type { Stage, StageResult, Vacancy } from './types.js'

/** Как называть этапы на языке работодателя. */
export const STAGE_TEXT: Record<Stage, { name: string; symptom: string }> = {
  view: { name: 'Увидели вакансию', symptom: 'Вакансию почти не видят' },
  apply: { name: 'Откликнулись', symptom: 'Много смотрят, мало откликаются' },
  invite: { name: 'Приглашены', symptom: 'Откликов много, а приглашать почти некого' },
  stay: { name: 'Остались в процессе', symptom: 'Приглашённые уходят сами' },
  accept: { name: 'Приняли оффер', symptom: 'Офферы отклоняют' },
}

/** Обычное значение коротко, рядом с нашим. */
export const usualValue = (stage: Stage, usual: number) => (stage === 'view' ? int(usual) : pct(usual))

/** Значение этапа: у просмотров это число в день, у остальных доля. */
export const stageValue = (stage: Stage, rate: number) =>
  stage === 'view' ? `${int(rate)} в день` : pct(rate)

/** Что стоит за долей: «37 из 1 913 просмотров». */
export function stageCounts(stage: Stage, v: Vacancy): string {
  switch (stage) {
    case 'view':
      return `${int(v.views)} за ${days(v.daysOpen)}`
    case 'apply':
      return `${int(v.applications)} из ${int(v.views)} ${outOf(v.views, 'просмотра', 'просмотров')}`
    case 'invite':
      return `${int(v.invitations)} из ${int(v.applications)} ${outOf(v.applications, 'отклика', 'откликов')}`
    case 'stay':
      return `${int(v.invitations - v.withdrawn)} из ${int(v.invitations)} ${outOf(v.invitations, 'приглашённого', 'приглашённых')}`
    case 'accept':
      return v.offers === 0 ? 'офферов ещё нет' : `${int(v.accepted)} из ${int(v.offers)} ${outOf(v.offers, 'оффера', 'офферов')}`
  }
}

/** Кого недосчитались: «примерно на 48 откликов меньше обычного». */
export function lostText(result: StageResult): string {
  const lost = roughly(result.lost)
  const n = int(lost)
  switch (result.stage) {
    case 'view':
      return `примерно на ${n} ${plural(lost, 'просмотр', 'просмотра', 'просмотров')} меньше обычного`
    case 'apply':
      return `примерно на ${n} ${plural(lost, 'отклик', 'отклика', 'откликов')} меньше обычного`
    case 'invite':
      return `примерно на ${n} ${plural(lost, 'приглашение', 'приглашения', 'приглашений')} меньше обычного`
    case 'stay':
      return `сами ушли примерно на ${n} ${plural(lost, 'человека', 'человека', 'человек')} больше обычного`
    case 'accept':
      return `примерно на ${n} ${plural(lost, 'согласие', 'согласия', 'согласий')} меньше обычного`
  }
}

import type { Segment } from '../core/types.js'

/** Обычный найм в каждой профессии. Числа придуманы, но подобраны правдоподобно. */
export interface SegmentProfile {
  name: string
  /** Слова, по которым кандидаты ищут такую работу. */
  searchWords: string[]
  viewsPerDay: number
  apply: number
  invite: number
  stay: number
  offer: number
  accept: number
  salary: number
  remoteShare: number
  replyDays: number
  steps: number
  daysToClose: number
}

export const SEGMENTS: Record<Segment, SegmentProfile> = {
  analyst: {
    name: 'аналитики',
    searchWords: ['аналитик'],
    viewsPerDay: 38, apply: 0.046, invite: 0.24, stay: 0.85, offer: 0.2, accept: 0.8,
    salary: 150, remoteShare: 0.75, replyDays: 2, steps: 3, daysToClose: 24,
  },
  backend: {
    name: 'backend-разработчики',
    searchWords: ['backend', 'разработчик'],
    viewsPerDay: 24, apply: 0.032, invite: 0.34, stay: 0.84, offer: 0.16, accept: 0.74,
    salary: 260, remoteShare: 0.85, replyDays: 2, steps: 3, daysToClose: 45,
  },
  sales: {
    name: 'менеджеры по продажам',
    searchWords: ['менеджер', 'продаж'],
    viewsPerDay: 45, apply: 0.06, invite: 0.28, stay: 0.82, offer: 0.2, accept: 0.78,
    salary: 110, remoteShare: 0.3, replyDays: 1.5, steps: 2, daysToClose: 18,
  },
  support: {
    name: 'специалисты поддержки',
    searchWords: ['поддержк', 'оператор'],
    viewsPerDay: 60, apply: 0.085, invite: 0.3, stay: 0.82, offer: 0.25, accept: 0.82,
    salary: 65, remoteShare: 0.6, replyDays: 1.5, steps: 2, daysToClose: 11,
  },
  design: {
    name: 'дизайнеры',
    searchWords: ['дизайнер'],
    viewsPerDay: 40, apply: 0.055, invite: 0.15, stay: 0.85, offer: 0.22, accept: 0.78,
    salary: 190, remoteShare: 0.75, replyDays: 3, steps: 3, daysToClose: 30,
  },
  marketing: {
    name: 'маркетологи',
    searchWords: ['маркетолог'],
    viewsPerDay: 42, apply: 0.055, invite: 0.2, stay: 0.85, offer: 0.2, accept: 0.8,
    salary: 120, remoteShare: 0.65, replyDays: 2.5, steps: 3, daysToClose: 24,
  },
}

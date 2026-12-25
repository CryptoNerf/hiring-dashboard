/** Этапы, на которых можно потерять кандидата. Порядок = порядок в воронке. */
export const STAGES = ['view', 'apply', 'invite', 'stay', 'accept'] as const
export type Stage = (typeof STAGES)[number]

export type Segment = 'analyst' | 'backend' | 'sales' | 'support' | 'design' | 'marketing'

export interface Review {
  id: string
  text: string
}

export interface Rejection {
  reason: string
  count: number
}

/** То, что платформа знает о любой вакансии, своей или чужой. */
export interface VacancyNumbers {
  segment: Segment
  daysOpen: number
  views: number
  applications: number
  invitations: number
  /** Приглашённые кандидаты, которые отказались сами, до решения компании. */
  withdrawn: number
  offers: number
  accepted: number
  salaryFrom: number
  salaryTo: number
  /** В тексте вакансии есть удалёнка или гибрид. */
  remoteInText: boolean
  /** Медиана: через сколько дней кандидат получает первый ответ. */
  replyDays: number
  /** Сколько этапов отбора проходит кандидат. */
  steps: number
}

export interface Vacancy extends VacancyNumbers {
  id: string
  title: string
  city: string
  closed: boolean
  text: string
  /** Медиана зарплаты в отправленных офферах, если офферы были. */
  offeredSalary: number | null
  /** Причины отказов компании на этапе отклика. */
  rejections: Rejection[]
  reviews: Review[]
}

export interface Dataset {
  vacancies: Vacancy[]
  market: VacancyNumbers[]
}

export type CauseId =
  | 'salary'
  | 'remote'
  | 'title'
  | 'mismatch'
  | 'slowReply'
  | 'manySteps'
  | 'offerBelowRange'

/** Найденная кодом причина с доказательством. */
export interface Cause {
  id: CauseId
  /** Коротко для заголовка: «вилка на 20% ниже рынка». */
  short: string
  /** Доказательство: у вас против обычного. */
  label: string
  yours: string
  usual: string
  /** Насколько сильно отклонение, чтобы упорядочить причины. */
  strength: number
}

/** Факторы, которые проверяем у каждой вакансии, даже если они в норме. */
export type FactorId = Extract<CauseId, 'salary' | 'remote' | 'slowReply' | 'manySteps'>

export interface Factor {
  id: FactorId
  label: string
  yours: string
  usual: string
  /** Отличие от обычного меньше порога, с которого фактор может быть причиной. */
  ok: boolean
}

export interface StageResult {
  stage: Stage
  /** ok: в норме, broken: теряем заметно больше обычного, few: мало данных, чтобы судить. */
  status: 'ok' | 'broken' | 'few'
  /** Наша доля и доля у похожих вакансий. Для просмотров это просмотры в день. */
  rate: number
  usual: number
  /** rate / usual */
  ratio: number
  /** Вероятность увидеть такой или худший результат, если на самом деле всё как у похожих. */
  pValue: number
  /** Сколько человек недосчитались на этом этапе. */
  lost: number
}

export interface Diagnosis {
  status: 'problem' | 'ok' | 'early'
  stages: StageResult[]
  /** Этап, починка которого сильнее всего увеличит число нанятых. */
  bottleneck: StageResult | null
  causes: Cause[]
  /** Все проверенные факторы, чтобы было видно, что исключено. */
  factors: Factor[]
  confidence: 'high' | 'medium' | 'low'
  /** За сколько дней обычно закрывают похожие вакансии. */
  usualDaysToClose: number
  /** Открыта в полтора раза дольше похожих. Бывает и без слабого этапа. */
  overdue: boolean
  /** Чем больше, тем раньше стоит заняться вакансией. */
  priority: number
}

export type ReviewTopic =
  | 'Зарплата'
  | 'Формат работы'
  | 'Долгий ответ'
  | 'Много этапов'
  | 'Оффер не совпал с обещанием'
  | 'Требования'
  | 'Условия работы'
  | 'Общение'
  | 'Хвалят'
  | 'Другое'

/** Объяснение для работодателя. Одинаковая форма у ИИ и у запасных шаблонов. */
export interface Explanation {
  headline: string
  why: string
  actions: { title: string; how: string }[]
  /** Готовый текст, который можно скопировать. */
  ready: { label: string; text: string } | null
  /** Предположение ИИ, которое цифрами не подтверждено. */
  hypothesis: string | null
  /** Когда этот совет может оказаться неверным. */
  caveat: string
  reviewTopics: { id: string; topic: ReviewTopic }[]
}

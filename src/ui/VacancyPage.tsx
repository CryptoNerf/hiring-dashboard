import { ArrowLeft, Check, Copy, Sparkles } from 'lucide-react'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { explainByRules } from '../ai/rules.js'
import { SAVED } from '../ai/saved.js'
import { diagnose } from '../core/diagnose.js'
import { applyEdits, type Edits } from '../core/edits.js'
import { days, int, plural, range } from '../core/format.js'
import { STAGE_TEXT, stageValue } from '../core/stages.js'
import type { Diagnosis, Explanation, ReviewTopic, Vacancy } from '../core/types.js'
import { market, similarTo } from './company'
import { Fold } from './Fold'
import { Sandbox } from './Sandbox'
import { StageBars } from './StageBars'
import { askLiveAi, sourceText, unavailableText, type LiveAnswer } from './useLiveAi'
import type { useVerdicts } from './useVerdicts'

const CONFIDENCE: Record<Diagnosis['confidence'], string> = {
  high: 'Уверенность высокая: на случайность это не похоже, и причина видна в данных.',
  medium: 'Уверенность средняя: причина видна, но людей на этом этапе пока немного.',
  low: 'Уверенность низкая: люди теряются точно, а причину данные не показывают.',
}

function CopyBox({ label, text }: { label: string; text: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setState('copied'),
      () => setState('failed'),
    )
  return (
    <div className="rounded-lg border bg-muted/60 p-4" data-slot="ready">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 className="text-[15px] font-semibold">{label}</h3>
        <Button variant="outline" size="lg" className="h-10 px-3" onClick={copy}>
          {state === 'copied' ? <Check data-icon="inline-start" /> : <Copy data-icon="inline-start" />}
          {{ idle: 'Скопировать', copied: 'Скопировано', failed: 'Выделите текст вручную' }[state]}
        </Button>
      </div>
      <p className="mt-2 text-[15px] leading-relaxed">{text}</p>
    </div>
  )
}

function Section({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <Card className={cn('gap-4 px-4 py-5 text-[15px] leading-relaxed sm:px-7 sm:py-6', className)}>
      <h2 className="text-xl leading-tight font-semibold tracking-tight">{title}</h2>
      {children}
    </Card>
  )
}

/** Отзывы, сгруппированные по темам. Темы расставил ИИ, количество считает код. */
function Reviews({ vacancy, topics }: { vacancy: Vacancy; topics: Explanation['reviewTopics'] }) {
  if (vacancy.reviews.length === 0) return null
  const groups = new Map<ReviewTopic | 'Без темы', string[]>()
  for (const review of vacancy.reviews) {
    const topic = topics.find((t) => t.id === review.id)?.topic ?? 'Без темы'
    groups.set(topic, [...(groups.get(topic) ?? []), review.text])
  }
  const sorted = [...groups].sort((a, b) => Number(a[0] === 'Хвалят') - Number(b[0] === 'Хвалят') || b[1].length - a[1].length)
  return (
    <Section title="Что пишут кандидаты">
      <div className="divide-y">
        {sorted.map(([topic, texts]) => (
          <div key={topic} className="grid gap-x-6 gap-y-2 py-4 first:pt-0 last:pb-0 md:grid-cols-[200px_minmax(0,1fr)]">
            <h3 className="font-semibold">
              {topic}{' '}
              <span className="text-sm font-normal text-muted-foreground md:block">
                {int(texts.length)} из {int(vacancy.reviews.length)}
              </span>
            </h3>
            <div className="grid gap-2">
              {texts.map((text) => (
                <blockquote key={text} className="max-w-[72ch]">
                  {text}
                </blockquote>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Section>
  )
}

/** Почему отказывал сам работодатель. Это тоже потери, но по его решению. */
function Rejections({ vacancy }: { vacancy: Vacancy }) {
  if (vacancy.rejections.length === 0) return null
  return (
    <div>
      <h3 className="font-semibold">Почему отказывали вы</h3>
      <ul className="mt-1 divide-y">
        {vacancy.rejections.map((r) => (
          <li key={r.reason} className="flex justify-between gap-4 py-2">
            <span>{r.reason}</span>
            <span className="shrink-0 text-muted-foreground">
              {int(r.count)} {plural(r.count, 'человек', 'человека', 'человек')}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

interface Props extends ReturnType<typeof useVerdicts> {
  original: Vacancy
  liveModel: string | null
}

export function VacancyPage({ original, liveModel, verdicts, setVerdict }: Props) {
  const [edits, setEdits] = useState<Edits>({})
  const [live, setLive] = useState<LiveAnswer | null>(null)
  const [request, setRequest] = useState({ busy: false, failed: false })

  // Номер запроса: если цифры успели поменяться, опоздавший ответ не показываем.
  const latest = useRef(0)

  const vacancy = useMemo(() => applyEdits(original, edits), [original, edits])
  const diagnosis = useMemo(() => diagnose(vacancy, market), [vacancy])
  const changed = Object.keys(edits).length > 0

  // Живой ответ важнее сохранённого, а сохранённый не годится, если цифры поменяли.
  const explanation = live?.explanation ?? (changed ? explainByRules(vacancy, diagnosis) : SAVED[original.id])
  const { bottleneck, causes } = diagnosis
  const verdict = verdicts[original.id]

  const changeNumbers = (next: Edits) => {
    latest.current++
    setEdits(next)
    setLive(null)
    setRequest({ busy: false, failed: false })
  }

  const ask = async () => {
    const id = ++latest.current
    setRequest({ busy: true, failed: false })
    try {
      const answer = await askLiveAi(original.id, edits)
      if (id !== latest.current) return
      setLive(answer)
      setRequest({ busy: false, failed: false })
    } catch {
      if (id !== latest.current) return
      setLive(null)
      setRequest({ busy: false, failed: true })
    }
  }

  return (
    <div className="grid gap-4 sm:gap-6">
      <nav>
        <a href="#" className="inline-flex min-h-11 items-center gap-1.5 font-medium text-primary hover:underline">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Все вакансии
        </a>
      </nav>

      <Card className="gap-0 py-0">
        <div className="grid gap-8 px-4 py-5 sm:px-7 sm:py-7 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-12">
          <div>
            <p className="text-[15px] font-medium">{vacancy.title}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {vacancy.city}, <span className="whitespace-nowrap">{range(vacancy.salaryFrom, vacancy.salaryTo)}</span>.{' '}
              {vacancy.closed ? 'Закрыта за' : 'Открыта'} {days(vacancy.daysOpen)}, похожие закрывают за {days(diagnosis.usualDaysToClose)}
            </p>
            <h1 className="mt-5 text-[26px] leading-tight font-semibold tracking-tight text-balance sm:text-3xl">{explanation.headline}</h1>
            <p className="mt-4 max-w-[60ch] text-base leading-relaxed">{explanation.why}</p>
          </div>
          <div className="border-t pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-12">
            <StageBars vacancy={vacancy} diagnosis={diagnosis} detailed />
            <p className="mt-1 text-sm text-muted-foreground">
              «Обычно» посчитано по {int(similarTo(vacancy))} похожим вакансиям других компаний.
            </p>
          </div>
        </div>
        <div data-slot="source" className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-t bg-muted/50 px-4 py-3 text-sm text-muted-foreground sm:px-7">
          <div className="grid gap-1">
            <p>{sourceText(live?.model ?? null, changed)}</p>
            {request.failed && <p role="status">{unavailableText(changed)}</p>}
          </div>
          {liveModel && (
            <Button variant="outline" size="lg" className="h-10 bg-card px-3 text-foreground" onClick={ask} disabled={request.busy}>
              <Sparkles data-icon="inline-start" />
              {request.busy ? 'ИИ думает…' : changed ? 'Объяснить с ИИ' : 'Спросить ИИ заново'}
            </Button>
          )}
        </div>
      </Card>

      <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-2">
        <Section title="Что сделать">
          <ol className="grid gap-4">
            {explanation.actions.map((a, i) => (
              <li key={a.title} className="grid grid-cols-[28px_minmax(0,1fr)] gap-x-3">
                <span className="flex size-7 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground" aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  <b className="text-[17px] leading-snug font-semibold">{a.title}</b>
                  <p className="mt-1">{a.how}</p>
                </div>
              </li>
            ))}
          </ol>
          {explanation.ready && <CopyBox key={explanation.ready.text} {...explanation.ready} />}

          {bottleneck && !changed && (
            <div className="flex flex-wrap items-center gap-3 border-t pt-4" data-slot="feedback">
              {verdict ? (
                <>
                  <p>
                    {verdict.verdict === 'done'
                      ? `Отмечено ${new Date(verdict.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}. Ждём рост на этапе «${STAGE_TEXT[bottleneck.stage].name}»: с ${stageValue(bottleneck.stage, bottleneck.rate)} до обычных ${stageValue(bottleneck.stage, bottleneck.usual)}. Сравнивать стоит через две недели.`
                      : 'Записали, что совет не подошёл.'}
                  </p>
                  <Button variant="outline" size="lg" className="h-10 px-3" onClick={() => setVerdict(original.id, null)}>
                    Отменить отметку
                  </Button>
                </>
              ) : (
                <>
                  <Button size="lg" className="h-10 px-4" onClick={() => setVerdict(original.id, 'done')}>
                    Отметить сделанным
                  </Button>
                  <Button variant="outline" size="lg" className="h-10 px-4" onClick={() => setVerdict(original.id, 'rejected')}>
                    Совет не подошёл
                  </Button>
                </>
              )}
            </div>
          )}
        </Section>

        <Section title={bottleneck ? 'Почему мы так думаем' : 'Подробнее'}>
          {bottleneck &&
            (causes.length > 0 ? (
              <Table className="text-[15px] max-sm:block">
                <TableHeader className="max-sm:block">
                  <TableRow className="hover:bg-transparent max-sm:grid max-sm:grid-cols-2">
                    {['Что сравнили', 'У вас', 'Обычно'].map((name) => (
                      <TableHead key={name} className="h-9 px-2 text-sm font-normal text-muted-foreground first:pl-0 last:pr-0 max-sm:h-8 max-sm:px-0 max-sm:first:hidden">
                        {name}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody className="max-sm:block">
                  {causes.map((c) => (
                    <TableRow key={c.id} className="hover:bg-transparent max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-3 max-sm:py-2.5">
                      {[c.label, c.yours, c.usual].map((text, i) => (
                        <TableCell key={i} className={cn('px-2 py-2.5 align-top leading-snug whitespace-normal first:pl-0 last:pr-0 max-sm:p-0 max-sm:wrap-anywhere max-sm:first:col-span-2 max-sm:first:pb-1 max-sm:first:text-muted-foreground', i === 1 && 'font-semibold')}>
                          {text}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p>Зарплата, формат, скорость ответа и число этапов не отличаются от рынка настолько, чтобы это объяснить.</p>
            ))}
          {bottleneck && explanation.hypothesis && (
            <p className="rounded-lg border border-dashed p-4" data-slot="hypothesis">
              <b className="font-semibold">Догадка ИИ.</b> {explanation.hypothesis}
            </p>
          )}
          {bottleneck && <p>{CONFIDENCE[diagnosis.confidence]}</p>}
          <Rejections vacancy={vacancy} />
          <div className="border-t pt-4">
            <h3 className="font-semibold">Когда этот совет неверен</h3>
            <p className="mt-1">{explanation.caveat}</p>
          </div>
        </Section>
      </div>

      <Reviews vacancy={vacancy} topics={explanation.reviewTopics.length ? explanation.reviewTopics : SAVED[original.id].reviewTopics} />

      <Card className="gap-0 divide-y py-0 text-[15px] leading-relaxed">
        <Fold title="Текст вакансии">
          <p className="max-w-[76ch]">{vacancy.text}</p>
        </Fold>
        <Sandbox vacancy={vacancy} edits={edits} headline={explanation.headline} onChange={changeNumbers} />
      </Card>
    </div>
  )
}

import { ArrowRight, TrendingDown } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { days, int } from '../core/format.js'
import { STAGE_TEXT } from '../core/stages.js'
import type { Cause, Stage } from '../core/types.js'
import { rows, type Row } from './company'
import { StageBars } from './StageBars'
import { capital } from './text'
import type { useVerdicts, Verdict } from './useVerdicts'

const causeText = (causes: Cause[]) =>
  causes.length > 0 ? capital(causes.map((c) => c.short).join(', ')) : 'По цифрам не видно, есть догадка ИИ'

/** Где теряются люди, коротко для бейджа. */
const LOST_AT: Record<Stage, string> = {
  view: 'Не видят вакансию',
  apply: 'Мало откликов',
  invite: 'Некого приглашать',
  stay: 'Уходят сами',
  accept: 'Отклоняют офферы',
}

function VerdictBadge({ verdict }: { verdict?: Verdict }) {
  if (!verdict) return null
  return <Badge variant="secondary">{verdict === 'done' ? 'Сделано' : 'Совет не подошёл'}</Badge>
}

function Stat({ value, label, note }: { value: number; label: string; note: string }) {
  return (
    <Card className="gap-1 px-2.5 sm:px-5">
      <p className="text-3xl font-semibold tracking-tight">{int(value)}</p>
      <p className="text-[13px] leading-snug font-medium sm:text-[15px]">{label}</p>
      <CardDescription className="max-sm:hidden">{note}</CardDescription>
    </Card>
  )
}

function StartHere({ row, verdict }: { row: Row; verdict?: Verdict }) {
  const { vacancy, diagnosis, explanation } = row
  return (
    <Card className="py-5 sm:py-7">
      <CardContent className="grid gap-8 px-4 sm:px-7 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-12">
        <div className="flex flex-col items-start">
          <p className="font-medium text-primary sm:text-[15px]">Начните с этой</p>
          <CardTitle className="mt-1 text-2xl leading-tight font-semibold tracking-tight">
            <h2 className="text-[length:inherit]">{vacancy.title}</h2>
          </CardTitle>
          <CardDescription className="mt-1">
            {vacancy.city}, открыта {days(vacancy.daysOpen)}, похожие закрывают за {days(diagnosis.usualDaysToClose)}
          </CardDescription>
          <div className="mt-2 empty:hidden">
            <VerdictBadge verdict={verdict} />
          </div>

          <dl className="mt-6 grid gap-5">
            <div>
              <dt className="text-sm text-muted-foreground">Что случилось</dt>
              <dd className="mt-1 text-lg leading-snug font-semibold">{STAGE_TEXT[diagnosis.bottleneck!.stage].symptom}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Почему</dt>
              <dd className="mt-1 text-[15px] leading-relaxed">{explanation.why}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Что сделать</dt>
              <dd className="mt-1">
                <ol className="grid list-decimal gap-1 pl-5 text-base leading-snug font-medium marker:text-muted-foreground">
                  {explanation.actions.map((a) => (
                    <li key={a.title} className="pl-1">
                      {a.title}
                    </li>
                  ))}
                </ol>
              </dd>
            </div>
          </dl>

          <Button asChild size="lg" className="mt-7 h-11 px-5 text-base">
            <a href={`#${vacancy.id}`}>
              Как это исправить
              <ArrowRight data-icon="inline-end" aria-hidden="true" />
            </a>
          </Button>
        </div>
        <div className="border-t pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-12">
          <StageBars vacancy={vacancy} diagnosis={diagnosis} />
        </div>
      </CardContent>
    </Card>
  )
}

function Where({ row: { vacancy, diagnosis } }: { row: Row }) {
  if (diagnosis.bottleneck) {
    return (
      <Badge variant="destructive" className="h-6 text-[13px]">
        <TrendingDown data-icon="inline-start" aria-hidden="true" />
        {LOST_AT[diagnosis.bottleneck.stage]}
      </Badge>
    )
  }
  return (
    <Badge variant="outline" className="h-6 text-[13px] text-muted-foreground">
      {vacancy.closed ? 'Закрыта' : diagnosis.status === 'early' ? 'Рано судить' : 'В норме'}
    </Badge>
  )
}

/** На телефоне строка таблицы становится блоком: ячейки идут друг под другом. */
const CELL = 'px-3 py-3.5 align-top text-[15px] leading-snug whitespace-normal first:pl-7 last:pr-7 max-md:p-0 max-md:first:pl-0 max-md:last:pr-0'
const HEAD = 'h-11 px-3 text-sm font-normal text-muted-foreground first:pl-7 last:pr-7'

function VacancyRow({ row, verdict }: { row: Row; verdict?: Verdict }) {
  const { vacancy, diagnosis, explanation } = row
  const problem = diagnosis.bottleneck !== null
  return (
    <TableRow className="relative max-md:grid max-md:justify-items-start max-md:gap-1.5 max-md:px-4 max-md:py-4">
      <TableCell className={CELL}>
        {/* Ссылка растянута на всю строку: нажать можно в любом месте. */}
        <a href={`#${vacancy.id}`} className="font-semibold no-underline after:absolute after:inset-0">
          {vacancy.title}
        </a>
        <div className="mt-1 empty:hidden">
          <VerdictBadge verdict={verdict} />
        </div>
      </TableCell>
      <TableCell className={CELL}>
        <span className="max-md:text-sm">
          <span className="md:hidden">Открыта </span>
          {days(vacancy.daysOpen)}
          <span className="md:hidden">, </span>
        </span>
        <span className="text-sm whitespace-nowrap text-muted-foreground md:block">обычно {diagnosis.usualDaysToClose}</span>
      </TableCell>
      <TableCell className={CELL}>
        <Where row={row} />
      </TableCell>
      <TableCell className={problem ? CELL : `${CELL} max-md:hidden`}>
        {problem ? causeText(diagnosis.causes) : <span className="text-muted-foreground">—</span>}
      </TableCell>
      <TableCell className={problem ? `${CELL} font-medium` : CELL}>{explanation.actions[0].title}</TableCell>
    </TableRow>
  )
}

export function Overview({ verdicts }: Pick<ReturnType<typeof useVerdicts>, 'verdicts'>) {
  const open = rows.filter((r) => !r.vacancy.closed)
  const problems = open.filter((r) => r.diagnosis.status === 'problem')
  const overdue = open.filter((r) => r.diagnosis.overdue)
  const fine = open.filter((r) => r.diagnosis.status === 'ok' && !r.diagnosis.overdue)
  const early = open.filter((r) => r.diagnosis.status === 'early')
  const [first, ...rest] = rows

  return (
    <div className="grid gap-4 sm:gap-6">
      <h1 className="text-[28px] leading-tight font-semibold tracking-tight sm:text-4xl">
        {problems.length} из {open.length} открытых вакансий теряют кандидатов
      </h1>

      <section className="grid grid-cols-3 gap-2 sm:gap-4" aria-label="Коротко о вакансиях">
        <Stat value={problems.length} label="С проблемой" note="Люди теряются заметно чаще обычного" />
        <Stat value={overdue.length} label="Висят дольше обычного" note="Более чем в полтора раза дольше похожих" />
        <Stat
          value={fine.length}
          label="В норме"
          note={early.length > 0 ? `И ещё ${early.length}, о которых рано судить` : 'Идут не хуже похожих'}
        />
      </section>

      <StartHere row={first} verdict={verdicts[first.vacancy.id]?.verdict} />

      <Card className="gap-0 py-0">
        <h2 className="border-b px-4 py-4 text-lg leading-snug font-semibold sm:px-7">Остальные вакансии</h2>
        <Table className="max-md:block">
          <TableHeader className="max-md:hidden">
            <TableRow className="hover:bg-transparent">
              <TableHead className={HEAD}>Вакансия</TableHead>
              <TableHead className={HEAD}>Открыта</TableHead>
              <TableHead className={HEAD}>Где теряются</TableHead>
              <TableHead className={HEAD}>Причина</TableHead>
              <TableHead className={HEAD}>Что сделать</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="max-md:block">
            {rest.map((row) => (
              <VacancyRow key={row.vacancy.id} row={row} verdict={verdicts[row.vacancy.id]?.verdict} />
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  )
}

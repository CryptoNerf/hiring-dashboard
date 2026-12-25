import { TrendingDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { capital } from './text'
import { lostText, STAGE_TEXT, stageCounts, stageValue, usualValue } from '../core/stages.js'
import type { Diagnosis, StageResult, Vacancy } from '../core/types.js'

/** Пунктир «обычно» стоит на 80% ширины, чтобы было видно и тех, кто лучше. */
const USUAL_AT = 80
const width = (s: StageResult) => Math.min(100, s.ratio * USUAL_AT)

const GRID = 'grid grid-cols-[minmax(0,1fr)_5rem_4rem] items-center gap-x-3 sm:grid-cols-[minmax(0,1fr)_6rem_4.5rem]'

interface Props {
  vacancy: Vacancy
  diagnosis: Diagnosis
  /** Показать под каждым этапом, сколько людей: «37 из 1 913 просмотров». */
  detailed?: boolean
}

/** Воронка полосками, как в Bar List: название внутри, наше значение и «обычно» справа. */
export function StageBars({ vacancy, diagnosis, detailed = false }: Props) {
  return (
    <div>
      <div className={cn(GRID, 'pb-2 text-sm text-muted-foreground')} aria-hidden="true">
        <span>Этап</span>
        <span className="text-right">У вас</span>
        <span className="text-right">Обычно</span>
      </div>
      <ol className="grid gap-4 sm:gap-2.5">
        {diagnosis.stages.map((s) => {
          const main = diagnosis.bottleneck?.stage === s.stage
          const few = s.status === 'few'
          return (
            <li key={s.stage} className={GRID}>
              {/* На телефоне полоска под названием, на широком экране название внутри неё. */}
              <div className={cn('relative col-span-full row-start-2 mt-1.5 h-3 sm:col-span-1 sm:col-start-1 sm:row-start-1 sm:mt-0', detailed ? 'sm:h-14' : 'sm:h-11')}>
                {!few && (
                  <span
                    className={cn('absolute inset-y-0 left-0 min-w-1 rounded-sm sm:rounded-md', main ? 'bg-destructive/45 sm:bg-destructive/25' : 'bg-primary/35 sm:bg-primary/15')}
                    style={{ width: `${width(s)}%` }}
                  />
                )}
                {main && (
                  <span className="absolute inset-y-0 bg-destructive/6" style={{ left: `${width(s)}%`, right: `${100 - USUAL_AT}%` }} />
                )}
                <span
                  className={cn('absolute -inset-y-1 border-l-2 sm:inset-y-0 border-dashed', main ? 'border-destructive' : 'border-foreground/25')}
                  style={{ left: `${USUAL_AT}%` }}
                />
              </div>
              <span className={cn('relative col-start-1 row-start-1 text-[15px] sm:px-3', main && 'font-semibold', few && 'text-muted-foreground')}>
                {STAGE_TEXT[s.stage].name}
                {detailed && (
                  <span className="block text-[13px] leading-tight font-normal text-muted-foreground">{stageCounts(s.stage, vacancy)}</span>
                )}
              </span>
              {few ? (
                <span className="col-span-2 col-start-2 row-start-1 text-right text-sm text-muted-foreground">мало данных</span>
              ) : (
                <>
                  <span className={cn('col-start-2 row-start-1 text-right text-[15px] font-medium', main && 'text-lg font-bold text-destructive')}>
                    {stageValue(s.stage, s.rate)}
                  </span>
                  <span className="col-start-3 row-start-1 text-right text-[15px] text-muted-foreground">
                    <span className="sr-only">обычно </span>
                    {usualValue(s.stage, s.usual)}
                  </span>
                </>
              )}
              {main && (
                <p className="col-span-full flex items-start gap-1.5 pt-2 text-sm sm:px-3 sm:pb-1.5 sm:pt-1.5 font-medium text-destructive">
                  <TrendingDown className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>{detailed ? capital(lostText(s)) : `${stageCounts(s.stage, vacancy)}, ${lostText(s)}`}</span>
                </p>
              )}
            </li>
          )
        })}
      </ol>
      <p className="mt-4 text-sm text-muted-foreground">
        Пунктир: обычный уровень у похожих вакансий. Полоска короче, значит, людей на этом этапе меньше.
      </p>
    </div>
  )
}

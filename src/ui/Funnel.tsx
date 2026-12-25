import { int } from '../core/format.js'
import { lostText, STAGE_TEXT, stageCounts, stageValue, usualValue } from '../core/stages.js'
import type { Diagnosis, Stage, StageResult, Vacancy } from '../core/types.js'

/** Линия «обычно» стоит на 80% ширины, чтобы было видно и тех, кто лучше. */
const USUAL_AT = 80
const width = (s: StageResult) => `${Math.min(100, s.ratio * USUAL_AT)}%`

const COUNTS: { label: string; stage: Stage; pick: (v: Vacancy) => number }[] = [
  { label: 'просмотры', stage: 'view', pick: (v) => v.views },
  { label: 'отклики', stage: 'apply', pick: (v) => v.applications },
  { label: 'приглашения', stage: 'invite', pick: (v) => v.invitations },
  { label: 'офферы', stage: 'stay', pick: (v) => v.offers },
  { label: 'приняли', stage: 'accept', pick: (v) => v.accepted },
]

/** Сама воронка: сколько людей на каждом шаге. */
export function Counts({ vacancy, diagnosis }: { vacancy: Vacancy; diagnosis: Diagnosis }) {
  return (
    <ol className="counts">
      {COUNTS.map(({ label, stage, pick }) => (
        <li key={label} className={diagnosis.bottleneck?.stage === stage ? 'is-broken' : undefined}>
          <b>{int(pick(vacancy))}</b>
          <span>{label}</span>
        </li>
      ))}
    </ol>
  )
}

/** Каждый этап против обычного: полоска не дотягивает до линии, значит, здесь теряются люди. */
export function Funnel({ vacancy, diagnosis }: { vacancy: Vacancy; diagnosis: Diagnosis }) {
  return (
    <div className="funnel" style={{ '--usual': USUAL_AT / 100 } as React.CSSProperties}>
      <p className="funnel-head" aria-hidden="true">
        <span>обычно</span>
      </p>
      <ol>
        {diagnosis.stages.map((s) => {
          const main = diagnosis.bottleneck?.stage === s.stage
          return (
            <li key={s.stage} className={`stage is-${main ? 'broken' : s.status === 'few' ? 'few' : 'ok'}`}>
              <div className="stage-name">
                <b>{STAGE_TEXT[s.stage].name}</b>
                <span>{stageCounts(s.stage, vacancy)}</span>
              </div>
              <div className="track">
                {main && <i className="gap" style={{ left: width(s) }} />}
                {s.status !== 'few' && <i className="fill" style={{ width: width(s) }} />}
              </div>
              <div className="stage-value">
                {s.status === 'few' ? (
                  <span>мало данных</span>
                ) : (
                  <>
                    <b>{stageValue(s.stage, s.rate)}</b>
                    <span>обычно {usualValue(s.stage, s.usual)}</span>
                  </>
                )}
              </div>
              {main && <p className="stage-lost"><span>{lostText(s)}</span></p>}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** Та же картинка в строке списка. */
export function MiniFunnel({ diagnosis }: { diagnosis: Diagnosis }) {
  return (
    <div className="mini" style={{ '--usual': USUAL_AT / 100 } as React.CSSProperties} aria-hidden="true">
      {diagnosis.stages.map((s) => (
        <i
          key={s.stage}
          className={diagnosis.bottleneck?.stage === s.stage ? 'is-broken' : s.status === 'few' ? 'is-few' : undefined}
          style={{ width: s.status === 'few' ? undefined : width(s) }}
        />
      ))}
    </div>
  )
}

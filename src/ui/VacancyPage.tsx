import { useMemo, useRef, useState } from 'react'
import { explainByRules } from '../ai/rules.js'
import { SAVED } from '../ai/saved.js'
import { diagnose } from '../core/diagnose.js'
import { applyEdits, type Edits } from '../core/edits.js'
import { days, int, plural, range } from '../core/format.js'
import { STAGE_TEXT, stageValue } from '../core/stages.js'
import type { Diagnosis, Explanation, ReviewTopic, Vacancy } from '../core/types.js'
import { market, similarTo } from './company'
import { Counts, Funnel } from './Funnel'
import { Sandbox } from './Sandbox'
import { askLiveAi } from './useLiveAi'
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
    <div className="ready">
      <div>
        <h3>{label}</h3>
        <button type="button" className="quiet" onClick={copy}>
          {{ idle: 'Скопировать', copied: 'Скопировано', failed: 'Выделите текст вручную' }[state]}
        </button>
      </div>
      <p>{text}</p>
    </div>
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
    <section className="reviews">
      <h2>Что пишут кандидаты</h2>
      {sorted.map(([topic, texts]) => (
        <div key={topic} className="topic">
          <h3>
            {topic} <span>{int(texts.length)} из {int(vacancy.reviews.length)}</span>
          </h3>
          <div>
            {texts.map((text) => (
              <blockquote key={text}>{text}</blockquote>
            ))}
          </div>
        </div>
      ))}
    </section>
  )
}

interface Props extends ReturnType<typeof useVerdicts> {
  original: Vacancy
  liveModel: string | null
}

export function VacancyPage({ original, liveModel, verdicts, setVerdict }: Props) {
  const [edits, setEdits] = useState<Edits>({})
  const [live, setLive] = useState<Explanation | null>(null)
  const [request, setRequest] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null })

  // Номер запроса: если цифры успели поменяться, опоздавший ответ не показываем.
  const latest = useRef(0)

  const vacancy = useMemo(() => applyEdits(original, edits), [original, edits])
  const diagnosis = useMemo(() => diagnose(vacancy, market), [vacancy])
  const changed = Object.keys(edits).length > 0

  // Живой ответ важнее сохранённого, а сохранённый не годится, если цифры поменяли.
  const explanation = live ?? (changed ? explainByRules(vacancy, diagnosis) : SAVED[original.id])
  const { bottleneck, causes } = diagnosis
  const verdict = verdicts[original.id]

  const changeNumbers = (next: Edits) => {
    latest.current++
    setEdits(next)
    setLive(null)
    setRequest({ busy: false, error: null })
  }

  const ask = async () => {
    const id = ++latest.current
    setRequest({ busy: true, error: null })
    try {
      const answer = await askLiveAi(original.id, edits)
      if (id !== latest.current) return
      setLive(answer)
      setRequest({ busy: false, error: null })
    } catch (error) {
      if (id !== latest.current) return
      setRequest({ busy: false, error: `${(error as Error).message} Показываем прежнее объяснение.` })
    }
  }

  const source = live
    ? `Объяснение только что написала модель ${liveModel}. Числа посчитал код.`
    : changed
      ? 'Цифры изменены, поэтому объяснение собрано по шаблону, без ИИ.'
      : 'Объяснение написал ИИ (Claude) заранее. Числа посчитал код.'

  return (
    <>
      <nav>
        <a href="#">← Все вакансии</a>
      </nav>

      <section className={`lead${bottleneck ? '' : ' lead-calm'}`}>
        <div className="lead-text">
          <p className="lead-vacancy">
            {vacancy.title}, {vacancy.city},{' '}
            <span className="nowrap">{range(vacancy.salaryFrom, vacancy.salaryTo)}</span>.{' '}
            {vacancy.closed ? 'Закрыта за' : 'Открыта'} {days(vacancy.daysOpen)}, похожие закрывают за{' '}
            {days(diagnosis.usualDaysToClose)}
          </p>
          <h1>{explanation.headline}</h1>
          <p className="lead-why">{explanation.why}</p>
        </div>
        <div className="lead-data">
          <Counts vacancy={vacancy} diagnosis={diagnosis} />
          <Funnel vacancy={vacancy} diagnosis={diagnosis} />
          <p className="lead-note">
            «Обычно» посчитано по {int(similarTo(vacancy))} похожим вакансиям других компаний.
          </p>
        </div>
      </section>

      <div className="source">
        <p>{source}</p>
        {liveModel && (
          <button type="button" className="quiet" onClick={ask} disabled={request.busy}>
            {request.busy ? 'ИИ думает…' : changed ? 'Объяснить с ИИ' : 'Спросить ИИ заново'}
          </button>
        )}
        {request.error && <p role="alert">{request.error}</p>}
      </div>

      <div className="columns">
        <section className="todo">
          <h2>Что сделать</h2>
          <ol className="actions">
            {explanation.actions.map((a) => (
              <li key={a.title}>
                <b>{a.title}</b>
                <p>{a.how}</p>
              </li>
            ))}
          </ol>
          {explanation.ready && <CopyBox key={explanation.ready.text} {...explanation.ready} />}

          {bottleneck && !changed && (
            <div className="feedback">
              {verdict ? (
                <>
                  <p>
                    {verdict.verdict === 'done'
                      ? `Отмечено ${new Date(verdict.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}. Ждём рост на этапе «${STAGE_TEXT[bottleneck.stage].name}»: с ${stageValue(bottleneck.stage, bottleneck.rate)} до обычных ${stageValue(bottleneck.stage, bottleneck.usual)}. Сравнивать стоит через две недели.`
                      : 'Записали, что совет не подошёл.'}
                  </p>
                  <button type="button" className="quiet" onClick={() => setVerdict(original.id, null)}>
                    Отменить отметку
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="button" onClick={() => setVerdict(original.id, 'done')}>
                    Отметить сделанным
                  </button>
                  <button type="button" className="quiet" onClick={() => setVerdict(original.id, 'rejected')}>
                    Совет не подошёл
                  </button>
                </>
              )}
            </div>
          )}
        </section>

        <div className="proof">
          {bottleneck && (
            <section>
              <h2>Почему мы так думаем</h2>
              {causes.length > 0 ? (
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Что сравнили</th>
                      <th scope="col">У вас</th>
                      <th scope="col">Обычно</th>
                    </tr>
                  </thead>
                  <tbody>
                    {causes.map((c) => (
                      <tr key={c.id}>
                        <th scope="row">{c.label}</th>
                        <td>{c.yours}</td>
                        <td>{c.usual}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p>Зарплата, формат, скорость ответа и число этапов не отличаются от рынка настолько, чтобы это объяснить.</p>
              )}
              {explanation.hypothesis && (
                <p className="hypothesis">
                  <b>Догадка ИИ.</b> {explanation.hypothesis}
                </p>
              )}
              <p>{CONFIDENCE[diagnosis.confidence]}</p>
            </section>
          )}
          <section>
            <h2>Когда этот совет неверен</h2>
            <p>{explanation.caveat}</p>
          </section>
        </div>
      </div>

      <Reviews vacancy={vacancy} topics={explanation.reviewTopics.length ? explanation.reviewTopics : SAVED[original.id].reviewTopics} />

      <details className="sandbox">
        <summary>Текст вакансии</summary>
        <p>{vacancy.text}</p>
        {vacancy.rejections.length > 0 && (
          <p>
            Почему отказывали вы:{' '}
            {vacancy.rejections
              .map((r) => `${r.reason.charAt(0).toLowerCase()}${r.reason.slice(1)} (${int(r.count)} ${plural(r.count, 'человек', 'человека', 'человек')})`)
              .join(', ')}
            .
          </p>
        )}
      </details>
      <Sandbox vacancy={vacancy} edits={edits} headline={explanation.headline} onChange={changeNumbers} />
    </>
  )
}

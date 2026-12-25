import { days, plural } from '../core/format.js'
import { STAGE_TEXT } from '../core/stages.js'
import type { Cause } from '../core/types.js'
import { Counts, Funnel, MiniFunnel } from './Funnel'
import { rows, type Row } from './company'
import type { useVerdicts, Verdict } from './useVerdicts'

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const causeText = (causes: Cause[]) =>
  causes.length > 0 ? capital(causes.map((c) => c.short).join(', ')) : 'По цифрам не видно, есть догадка ИИ'

function Tag({ verdict }: { verdict?: Verdict }) {
  if (!verdict) return null
  return <em className="tag">{verdict === 'done' ? 'Сделано' : 'Совет не подошёл'}</em>
}

function Problem({ row, verdict }: { row: Row; verdict?: Verdict }) {
  const { vacancy, diagnosis, explanation } = row
  return (
    <li>
      <a className="row" href={`#${vacancy.id}`}>
        <span className="cell-title">
          <b>{vacancy.title}</b>
          <span>
            {days(vacancy.daysOpen)}, обычно {diagnosis.usualDaysToClose}
          </span>
          <Tag verdict={verdict} />
        </span>
        <span className="cell-where">
          <MiniFunnel diagnosis={diagnosis} />
          <span>{STAGE_TEXT[diagnosis.bottleneck!.stage].symptom}</span>
        </span>
        <span className="cell-why">{causeText(diagnosis.causes)}</span>
        <span className="cell-do">{explanation.actions[0].title}</span>
      </a>
    </li>
  )
}

function Calm({ title, note, items }: { title: string; note: string; items: Row[] }) {
  if (items.length === 0) return null
  return (
    <section className="calm">
      <h2>{title}</h2>
      <p>{note}</p>
      <ul>
        {items.map(({ vacancy, diagnosis }) => (
          <li key={vacancy.id}>
            <a href={`#${vacancy.id}`}>{vacancy.title}</a>
            <span>
              {days(vacancy.daysOpen)}, обычно {diagnosis.usualDaysToClose}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function Overview({ verdicts }: Pick<ReturnType<typeof useVerdicts>, 'verdicts'>) {
  const open = rows.filter((r) => !r.vacancy.closed)
  const problems = open.filter((r) => r.diagnosis.status === 'problem')
  const [first, ...rest] = problems

  return (
    <>
      <header className="top">
        <h1>
          {problems.length} из {open.length} открытых вакансий теряют кандидатов
        </h1>
        <p>Сверху та, где потери больше, а срок уже вышел. Начните с неё.</p>
      </header>

      <section className="lead">
        <div className="lead-text">
          <p className="lead-vacancy">
            {first.vacancy.title}, {first.vacancy.city}. Открыта {days(first.vacancy.daysOpen)}, похожие закрывают за{' '}
            {days(first.diagnosis.usualDaysToClose)}
          </p>
          <h2>{first.explanation.headline}</h2>
          <Tag verdict={verdicts[first.vacancy.id]?.verdict} />
          <h3>Что сделать</h3>
          <ol className="lead-actions">
            {first.explanation.actions.map((a) => (
              <li key={a.title}>{a.title}</li>
            ))}
          </ol>
          <a className="button" href={`#${first.vacancy.id}`}>
            Как это исправить
          </a>
        </div>
        <div className="lead-data">
          <Counts vacancy={first.vacancy} diagnosis={first.diagnosis} />
          <Funnel vacancy={first.vacancy} diagnosis={first.diagnosis} />
        </div>
      </section>

      <section className="problems">
        <h2>
          Ещё {rest.length} {plural(rest.length, 'вакансия', 'вакансии', 'вакансий')} с проблемой
        </h2>
        <div className="row row-head" aria-hidden="true">
          <span>Вакансия</span>
          <span>Где теряются люди</span>
          <span>Почему</span>
          <span>Что сделать</span>
        </div>
        <ul>
          {rest.map((row) => (
            <Problem key={row.vacancy.id} row={row} verdict={verdicts[row.vacancy.id]?.verdict} />
          ))}
        </ul>
      </section>

      <div className="calm-group">
        <Calm
          title="Не трогайте"
          note="Открыты и идут не хуже похожих."
          items={open.filter((r) => r.diagnosis.status === 'ok')}
        />
        <Calm
          title="Рано судить"
          note="Меньше недели, любой вывод будет случайным."
          items={open.filter((r) => r.diagnosis.status === 'early')}
        />
        <Calm title="Уже закрыты" note="Посмотрите, что сработало." items={rows.filter((r) => r.vacancy.closed)} />
      </div>
    </>
  )
}

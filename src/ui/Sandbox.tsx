import { useState } from 'react'
import { cleanNumber, EDIT_FIELDS, type Edits, type NumberField } from '../core/edits.js'
import type { Vacancy } from '../core/types.js'

interface Props {
  /** Вакансия с учётом правок. */
  vacancy: Vacancy
  edits: Edits
  headline: string
  onChange: (edits: Edits) => void
}

/** Пока человек печатает, показываем его текст, чтобы поле можно было очистить и набрать заново. */
function NumberInput({ field, value, onChange }: { field: NumberField; value: number; onChange: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <input
      id={`edit-${field}`}
      type="number"
      inputMode="decimal"
      min={0}
      step={field === 'replyDays' ? 0.5 : 1}
      value={draft ?? value}
      onChange={(e) => {
        setDraft(e.target.value)
        if (Number.isFinite(e.target.valueAsNumber)) onChange(cleanNumber(field, e.target.valueAsNumber))
      }}
      onBlur={() => setDraft(null)}
    />
  )
}

/** Песочница: меняете числа, и вывод пересчитывается сразу. Так видно, что он не нарисован заранее. */
export function Sandbox({ vacancy, edits, headline, onChange }: Props) {
  const changed = Object.keys(edits).length > 0
  return (
    <details className="sandbox">
      <summary>Проверить на других цифрах</summary>
      <p>Поменяйте любое число, и вывод пересчитается сразу.</p>
      <div className="fields">
        {EDIT_FIELDS.map(({ key, label }) => (
          <label key={key}>
            <span>{label}</span>
            <NumberInput field={key} value={vacancy[key]} onChange={(value) => onChange({ ...edits, [key]: value })} />
          </label>
        ))}
        <label className="check">
          <input
            id="edit-remote"
            type="checkbox"
            checked={vacancy.remoteInText}
            onChange={(e) => onChange({ ...edits, remoteInText: e.target.checked })}
          />
          <span>В тексте есть удалёнка или гибрид</span>
        </label>
      </div>
      <p className="verdict" aria-live="polite">
        <span>Вывод:</span> {headline}
      </p>
      {changed && (
        <button type="button" className="quiet" onClick={() => onChange({})}>
          Вернуть исходные цифры
        </button>
      )}
    </details>
  )
}

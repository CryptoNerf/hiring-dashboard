import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cleanNumber, EDIT_FIELDS, type Edits, type NumberField } from '../core/edits.js'
import type { Vacancy } from '../core/types.js'
import { Fold } from './Fold'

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
    <Input
      className="h-11 bg-card text-base md:text-base"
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
    <Fold title="Проверить на других цифрах">
      <p>Поменяйте любое число, и вывод пересчитается сразу.</p>
      <div className="mt-4 grid grid-cols-2 items-end gap-x-4 gap-y-4 sm:grid-cols-3 lg:grid-cols-5">
        {EDIT_FIELDS.map(({ key, label }) => (
          <div key={key} className="grid gap-1.5">
            <Label htmlFor={`edit-${key}`} className="text-sm font-normal text-muted-foreground">
              {label}
            </Label>
            <NumberInput field={key} value={vacancy[key]} onChange={(value) => onChange({ ...edits, [key]: value })} />
          </div>
        ))}
        <div className="col-span-full flex min-h-11 items-center gap-2.5">
          <Checkbox
            id="edit-remote"
            className="size-5"
            checked={vacancy.remoteInText}
            onCheckedChange={(checked) => onChange({ ...edits, remoteInText: checked === true })}
          />
          <Label htmlFor="edit-remote" className="text-[15px] font-normal">
            В тексте есть удалёнка или гибрид
          </Label>
        </div>
      </div>
      <p className="mt-3 rounded-lg bg-muted px-4 py-3 font-semibold" aria-live="polite">
        <span className="font-normal text-muted-foreground">Вывод:</span> {headline}
      </p>
      {changed && (
        <Button variant="outline" size="lg" className="mt-4 h-10 px-3" onClick={() => onChange({})}>
          Вернуть исходные цифры
        </Button>
      )}
    </Fold>
  )
}

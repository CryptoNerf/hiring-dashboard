import { useEffect, useState } from 'react'
import type { Edits } from '../core/edits.js'
import type { Explanation } from '../core/types.js'

const URL = '/api/explain'

/** Название модели, если живой ИИ подключён на сервере. Иначе null. */
export function useLiveModel(): string | null {
  const [model, setModel] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    fetch(URL)
      .then((r) => (r.ok ? (r.json() as Promise<{ enabled: boolean; model: string | null }>) : null))
      .then((info) => active && info?.enabled && setModel(info.model))
      // На статическом хостинге сервера нет. Это не ошибка: работаем на сохранённых ответах.
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])
  return model
}

export interface LiveAnswer {
  explanation: Explanation
  /** Модель, которая ответила на самом деле: могла сработать запасная. */
  model: string
}

/** Дольше человек не ждёт, даже если сервер завис. */
const WAIT_MS = 20_000

export async function askLiveAi(vacancyId: string, edits: Edits): Promise<LiveAnswer> {
  const response = await fetch(URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ vacancyId, edits }),
    signal: AbortSignal.timeout(WAIT_MS),
  })
  const body = (await response.json()) as Partial<LiveAnswer>
  if (!response.ok || !body.explanation || !body.model) throw new Error('Живой ИИ недоступен')
  return { explanation: body.explanation, model: body.model }
}

/** Честная подпись: кто написал объяснение, которое сейчас на экране. */
export function sourceText(liveModel: string | null, changed: boolean): string {
  if (liveModel) return `Объяснение только что написала модель ${liveModel}. Числа посчитал код.`
  return changed
    ? 'Цифры изменены, поэтому объяснение собрано по шаблону, без ИИ.'
    : 'Объяснение написал ИИ (Claude) заранее. Числа посчитал код.'
}

export const unavailableText = (changed: boolean) =>
  `Живой ИИ сейчас недоступен. Показываем ${changed ? 'объяснение по алгоритму' : 'объяснение, подготовленное заранее'}.`

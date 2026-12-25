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

export async function askLiveAi(vacancyId: string, edits: Edits): Promise<Explanation> {
  const response = await fetch(URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ vacancyId, edits }),
  })
  const body = (await response.json().catch(() => null)) as { explanation?: Explanation; error?: string } | null
  if (!response.ok || !body?.explanation) throw new Error(body?.error ?? 'ИИ сейчас не отвечает.')
  return body.explanation
}

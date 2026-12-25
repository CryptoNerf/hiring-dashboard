import { useState } from 'react'

/** Что работодатель решил по совету. В прототипе живёт только в этом браузере. */
export type Verdict = 'done' | 'rejected'
type Verdicts = Record<string, { verdict: Verdict; date: string }>

const KEY = 'hiring-dashboard-verdicts'

function load(): Verdicts {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Verdicts
  } catch {
    return {}
  }
}

export function useVerdicts() {
  const [verdicts, setVerdicts] = useState<Verdicts>(load)

  const setVerdict = (id: string, verdict: Verdict | null) => {
    const next = { ...verdicts }
    if (verdict) next[id] = { verdict, date: new Date().toISOString() }
    else delete next[id]
    setVerdicts(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      // Хранилище может быть закрыто настройками браузера. Отметка просто не переживёт перезагрузку.
    }
  }

  return { verdicts, setVerdict }
}

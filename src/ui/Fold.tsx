import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'

/** Раскрывающийся блок для второстепенного. */
export function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group px-4 sm:px-7">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 font-semibold [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="pb-6">{children}</div>
    </details>
  )
}

import type { ReactNode } from 'react'

/** A row of plain numbers, each with what it counts. */
export function Figures({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-secondary-200 bg-secondary-200 lg:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className="flex flex-col-reverse justify-end bg-white p-4 sm:p-5">
          <dt className="text-secondary-600">{label}</dt>
          <dd className="text-2xl font-semibold tabular-nums text-secondary-900">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Horizontal bars with the number written beside each one. */
export function Bars({ rows }: { rows: { label: string; value: number }[] }) {
  const highest = Math.max(1, ...rows.map((row) => row.value))
  return (
    <dl className="max-w-2xl space-y-2">
      {rows.map((row) => (
        <div key={row.label} className="grid grid-cols-[8rem_1fr] items-center gap-3">
          <dt className="truncate text-secondary-700">{row.label}</dt>
          <dd className="flex items-center gap-2.5">
            <span className="h-5 rounded-r bg-primary-600" style={{ width: `${(row.value / highest) * 85}%` }} aria-hidden="true" />
            <span className="tabular-nums font-medium text-secondary-900">{row.value}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** The last months, oldest first, with how many of the dates fall in each. */
export function countByMonth(dates: string[], months = 6) {
  const key = (date: Date) => date.toLocaleDateString('en-CA', { year: 'numeric', month: '2-digit', timeZone: 'Asia/Colombo' })
  const counts = new Map<string, number>()
  for (const date of dates) counts.set(key(new Date(date)), (counts.get(key(new Date(date))) ?? 0) + 1)
  const now = new Date()
  return Array.from({ length: months }, (_, index) => {
    const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1 - index), 15))
    return { label: month.toLocaleDateString('en-LK', { month: 'long', year: 'numeric' }), value: counts.get(key(month)) ?? 0 }
  })
}

'use client'

import { useState } from 'react'
import { saveHours } from '@/app/dashboard/provider/actions'
import { ActionForm } from '@/components/dashboard/ActionForm'
import type { DayAvailability, ProviderAvailability } from '@/types'

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const
const timeClass = 'min-h-11 rounded-lg border border-secondary-300 bg-white px-3 text-base text-secondary-900 focus-visible:border-primary-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500'

export function HoursForm({ availability }: { availability: ProviderAvailability | null }) {
  return (
    <ActionForm action={saveHours} submit="Save opening hours" className="max-w-xl">
      <ul className="divide-y divide-secondary-200 border-y border-secondary-200">
        {DAYS.map((day) => <Day key={day} day={day} hours={availability?.[day]} />)}
      </ul>
    </ActionForm>
  )
}

function Day({ day, hours }: { day: string; hours?: DayAvailability }) {
  const [open, setOpen] = useState(hours?.is_available ?? false)
  return (
    <li className="flex min-h-16 flex-wrap items-center gap-x-6 gap-y-2 py-2.5">
      <label className="flex min-h-11 w-36 items-center gap-3 font-medium capitalize text-secondary-900">
        <input type="checkbox" name={`${day}-open`} checked={open} onChange={(event) => setOpen(event.target.checked)} className="h-5 w-5" />
        {day}
      </label>
      {open ? (
        <div className="flex items-center gap-2 text-secondary-600">
          <input type="time" name={`${day}-start`} aria-label={`${day} opening time`} required defaultValue={hours?.start_time ?? '09:00'} className={timeClass} />
          to
          <input type="time" name={`${day}-end`} aria-label={`${day} closing time`} required defaultValue={hours?.end_time ?? '17:00'} className={timeClass} />
        </div>
      ) : <span className="text-secondary-500">Closed</span>}
    </li>
  )
}

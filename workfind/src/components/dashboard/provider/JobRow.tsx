import Link from 'next/link'
import { Row } from '@/components/dashboard/kit'
import type { JobWithCategory } from '@/lib/dashboard/queries'
import { budgetLabel, placeName, URGENCY_LABELS } from '@/lib/labels'
import { formatDate } from '@/lib/utils'

export function JobRow({ job }: { job: JobWithCategory }) {
  return (
    <Row className="relative hover:bg-secondary-50">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <Link href={`/dashboard/provider/job-requests/${job.id}`} className="font-semibold text-secondary-900 after:absolute after:inset-0">{job.title}</Link>
        <p className="font-medium text-secondary-900">{budgetLabel(job.budget_min, job.budget_max)}</p>
      </div>
      <p className="mt-1 line-clamp-2 max-w-prose text-secondary-700">{job.description}</p>
      <p className="mt-2 text-sm text-secondary-500">
        {placeName(job.city, job.district)}. {URGENCY_LABELS[job.urgency]}. Posted {formatDate(job.created_at)}.
      </p>
    </Row>
  )
}

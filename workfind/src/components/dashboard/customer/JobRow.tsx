import Link from 'next/link'
import { Row, Status } from '@/components/dashboard/kit'
import { placeName } from '@/lib/labels'
import { formatDate } from '@/lib/utils'
import type { JobRequest } from '@/types'

export type JobWithQuotes = JobRequest & { quotations: { id: string }[] }

export function JobRow({ job }: { job: JobWithQuotes }) {
  return (
    <Row className="relative hover:bg-secondary-50">
      <div className="flex items-start justify-between gap-3">
        <Link href={`/dashboard/customer/job-requests/${job.id}`} className="font-semibold text-secondary-900 after:absolute after:inset-0">{job.title}</Link>
        <Status value={job.status} />
      </div>
      <p className="mt-1 text-secondary-600">
        {placeName(job.city, job.district)}, posted {formatDate(job.created_at)}
      </p>
      <p className="mt-1 text-secondary-800">
        {job.quotations.length === 0 ? 'No quotations yet' : job.quotations.length === 1 ? '1 quotation' : `${job.quotations.length} quotations`}
      </p>
    </Row>
  )
}

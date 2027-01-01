import type { Metadata } from 'next'
import Link from 'next/link'
import { JobRow, type JobWithQuotes } from '@/components/dashboard/customer/JobRow'
import { QuoteCard } from '@/components/dashboard/customer/QuoteCard'
import { Empty, PageHeader, Row, Rows, Section } from '@/components/dashboard/kit'
import { Button } from '@/components/ui/Button'
import { requireRole } from '@/lib/auth/session'
import { isExpired, QUOTE_SELECT, type CustomerQuote } from '@/lib/dashboard/queries'

export const metadata: Metadata = { title: 'Dashboard' }

const linkClass = 'font-semibold text-primary-700 underline underline-offset-4'

export default async function CustomerOverview() {
  const { supabase, user, profile } = await requireRole('customer')
  const [jobs, quotes, reviews] = await Promise.all([
    supabase.from('job_requests').select('*, quotations (id)').eq('customer_id', user.id).order('created_at', { ascending: false }),
    supabase.from('quotations').select(QUOTE_SELECT).eq('status', 'pending').order('created_at', { ascending: false }),
    supabase.from('reviews').select('job_request_id').eq('customer_id', user.id),
  ])
  const error = jobs.error ?? quotes.error ?? reviews.error
  if (error) throw error

  const allJobs = jobs.data as JobWithQuotes[]
  const active = allJobs.filter((job) => !['completed', 'cancelled'].includes(job.status))
  const waiting = (quotes.data as unknown as CustomerQuote[]).filter((quote) => !isExpired(quote))
  const reviewed = new Set(reviews.data!.map((review) => review.job_request_id))
  const toReview = allJobs.filter((job) => job.status === 'completed' && job.quotations.length > 0 && !reviewed.has(job.id))
  const firstName = profile.full_name?.split(' ')[0]

  return (
    <>
      <PageHeader
        title={firstName ? `Hello, ${firstName}` : 'Your dashboard'}
        action={allJobs.length > 0 && <Button href="/dashboard/customer/job-requests/new">Post a job</Button>}
      />

      {allJobs.length === 0 && (
        <Empty
          title="Tell providers what you need"
          action={
            <div className="flex flex-wrap gap-3">
              <Button href="/dashboard/customer/job-requests/new">Post a job</Button>
              <Button href="/browse" variant="outline">Browse services</Button>
            </div>
          }
        >
          Post a job once and verified providers in that trade send you their prices. Or look through the services and contact someone yourself.
        </Empty>
      )}

      {waiting.length > 0 && (
        <Section
          title={waiting.length === 1 ? '1 quotation to answer' : `${waiting.length} quotations to answer`}
          action={waiting.length > 3 && <Link href="/dashboard/customer/quotations" className={linkClass}>See all</Link>}
        >
          <Rows>{waiting.slice(0, 3).map((quote) => <QuoteCard key={quote.id} quote={quote} showJob />)}</Rows>
        </Section>
      )}

      {toReview.length > 0 && (
        <Section title="Finished jobs to review">
          <Rows>
            {toReview.map((job) => (
              <Row key={job.id} className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-medium text-secondary-900">{job.title}</p>
                <Button href={`/dashboard/customer/job-requests/${job.id}#review`} variant="outline" size="sm">Write a review</Button>
              </Row>
            ))}
          </Rows>
        </Section>
      )}

      {allJobs.length > 0 && (
        <Section title="Current jobs" action={<Link href="/dashboard/customer/job-requests" className={linkClass}>All jobs</Link>}>
          {active.length ? (
            <Rows>{active.slice(0, 5).map((job) => <JobRow key={job.id} job={job} />)}</Rows>
          ) : (
            <p className="text-secondary-600">You have no jobs under way.</p>
          )}
        </Section>
      )}
    </>
  )
}

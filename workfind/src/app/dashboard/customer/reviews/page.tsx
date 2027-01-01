import type { Metadata } from 'next'
import Link from 'next/link'
import { ReviewForm } from '@/components/dashboard/customer/ReviewForm'
import { Empty, PageHeader, Row, Rows, Section, Status } from '@/components/dashboard/kit'
import { Stars } from '@/components/marketplace/Rating'
import { requireRole } from '@/lib/auth/session'
import { formatDate } from '@/lib/utils'
import type { Review } from '@/types'

export const metadata: Metadata = { title: 'Reviews' }

type Provider = { id: string; business_name: string }
type Hire = { provider: Provider | null; job: { id: string; title: string } }

export default async function ReviewsPage() {
  const { supabase, user } = await requireRole('customer')
  const [hires, written] = await Promise.all([
    supabase
      .from('quotations')
      .select('provider:provider_profiles (id, business_name), job:job_requests!inner (id, title, status)')
      .eq('status', 'accepted').eq('job.status', 'completed').eq('job.customer_id', user.id),
    supabase
      .from('reviews')
      .select('*, provider:provider_profiles (id, business_name)')
      .eq('customer_id', user.id).order('created_at', { ascending: false }),
  ])
  const error = hires.error ?? written.error
  if (error) throw error
  const reviews = written.data as unknown as (Review & { provider: Provider | null })[]
  const done = new Set(reviews.map((review) => review.job_request_id))
  const toReview = (hires.data as unknown as Hire[]).filter((hire) => hire.provider && !done.has(hire.job.id))

  return (
    <>
      <PageHeader title="Reviews" description="Reviews help the next person choose well, and good providers get found." />
      {toReview.length > 0 && (
        <Section title="Waiting for your review">
          <Rows>
            {toReview.map(({ job, provider }) => (
              <Row key={job.id}>
                <h3 className="mb-4 font-semibold text-secondary-900">{job.title}</h3>
                <ReviewForm jobId={job.id} providerId={provider!.id} providerName={provider!.business_name} />
              </Row>
            ))}
          </Rows>
        </Section>
      )}
      {reviews.length > 0 && (
        <Section title="Your reviews">
          <Rows>
            {reviews.map((review) => (
              <Row key={review.id}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    {review.provider ? (
                      <Link href={`/providers/${review.provider.id}`} className="font-semibold text-secondary-900 hover:underline">{review.provider.business_name}</Link>
                    ) : <p className="font-semibold text-secondary-900">No longer on WorkFind</p>}
                    <p className="mt-1 flex items-center gap-3 text-sm text-secondary-500"><Stars value={review.rating} /> {formatDate(review.created_at)}</p>
                  </div>
                  <Status value={review.status === 'flagged' ? 'pending' : review.status} />
                </div>
                {review.title && <p className="mt-3 font-medium text-secondary-900">{review.title}</p>}
                <p className="mt-1 max-w-prose whitespace-pre-line text-secondary-700">{review.content}</p>
              </Row>
            ))}
          </Rows>
        </Section>
      )}
      {toReview.length === 0 && reviews.length === 0 && (
        <Empty title="Nothing to review yet">When a job you posted is finished and marked as done, you can review the provider here.</Empty>
      )}
    </>
  )
}

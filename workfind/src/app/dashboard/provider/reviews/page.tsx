import type { Metadata } from 'next'
import { Empty, PageHeader, Row, Rows } from '@/components/dashboard/kit'
import { Rating, Stars } from '@/components/marketplace/Rating'
import { ReportButton } from '@/components/marketplace/ReportButton'
import { requireProvider } from '@/lib/auth/session'
import { formatDate } from '@/lib/utils'
import type { Review } from '@/types'

export const metadata: Metadata = { title: 'Reviews' }

export default async function ProviderReviewsPage() {
  const { supabase, provider } = await requireProvider()
  const { data, error } = await supabase
    .from('reviews').select('*, customer:profiles!reviews_customer_id_fkey (full_name), job:job_requests (title)')
    .eq('provider_id', provider.id).eq('status', 'published').order('created_at', { ascending: false })
  if (error) throw error
  const reviews = data as unknown as (Review & { customer: { full_name: string | null } | null; job: { title: string } | null })[]

  return (
    <>
      <PageHeader title="Reviews" description={reviews.length > 0 && <Rating value={provider.rating} count={provider.review_count} className="text-lg" />} />
      {reviews.length === 0 ? (
        <Empty title="No reviews yet">Customers can review you after they mark a job you won as done.</Empty>
      ) : (
        <Rows>
          {reviews.map((review) => (
            <Row key={review.id}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Stars value={review.rating} />
                <span className="text-sm text-secondary-500">{[review.customer?.full_name, formatDate(review.created_at)].filter(Boolean).join(', ')}</span>
              </div>
              {review.job && <p className="mt-1 text-sm text-secondary-600">{review.job.title}</p>}
              {review.title && <h2 className="mt-3 font-semibold text-secondary-900">{review.title}</h2>}
              <p className="mt-1 max-w-prose whitespace-pre-line text-secondary-800">{review.content}</p>
              <div className="-ml-3 mt-2"><ReportButton type="review" id={review.id} what="this review" /></div>
            </Row>
          ))}
        </Rows>
      )}
    </>
  )
}

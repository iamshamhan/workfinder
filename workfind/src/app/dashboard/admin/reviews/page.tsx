import type { Metadata } from 'next'
import { decideReview } from '@/app/dashboard/admin/actions'
import { ActionForm } from '@/components/dashboard/ActionForm'
import { ListTools, Pager } from '@/components/dashboard/admin/ListTools'
import { ReasonButton } from '@/components/dashboard/admin/ReasonButton'
import { Empty, PageHeader, Row, Rows, Status } from '@/components/dashboard/kit'
import { Stars } from '@/components/marketplace/Rating'
import { requireRole } from '@/lib/auth/session'
import { PAGE_SIZE, readFilters } from '@/lib/dashboard/admin'
import { formatDate } from '@/lib/utils'
import type { Review } from '@/types'

export const metadata: Metadata = { title: 'Reviews' }

const BASE = '/dashboard/admin/reviews'
const TABS: [string, string][] = [['', 'Waiting'], ['published', 'Published'], ['hidden', 'Hidden'], ['all', 'All']]
type FullReview = Review & { customer: { full_name: string | null } | null; provider: { business_name: string } | null; job: { title: string } | null }

export default async function AdminReviewsPage({ searchParams }: PageProps<'/dashboard/admin/reviews'>) {
  const { supabase } = await requireRole('admin')
  const filters = await readFilters(searchParams, TABS)
  let query = supabase
    .from('reviews').select('*, customer:profiles!reviews_customer_id_fkey (full_name), provider:provider_profiles (business_name), job:job_requests (title)')
  if (filters.id) query = query.eq('id', filters.id)
  else if (filters.status !== 'all') query = query.in('status', filters.status ? [filters.status] : ['pending', 'flagged'])
  const { data, error } = await query.order('created_at', { ascending: false }).range(...filters.range)
  if (error) throw error
  const reviews = data as unknown as FullReview[]

  return (
    <>
      <PageHeader title="Reviews" description="Publish honest reviews, good or bad. Hide the ones that are abusive, fake or share private details." />
      <ListTools base={BASE} tabs={TABS} filters={filters} />
      {reviews.length === 0 ? (
        <Empty title={filters.status || filters.id ? 'No reviews here' : 'No reviews are waiting'} />
      ) : (
        <Rows>
          {reviews.slice(0, PAGE_SIZE).map((review) => {
            const id = <input type="hidden" name="id" value={review.id} />
            return (
              <Row key={review.id}>
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                  <div>
                    <Stars value={review.rating} />
                    <p className="mt-1 text-secondary-600">
                      {review.customer?.full_name ?? 'A customer'} about {review.provider?.business_name ?? 'a provider'}, {formatDate(review.created_at)}
                    </p>
                    {review.job && <p className="text-sm text-secondary-500">Job: {review.job.title}</p>}
                  </div>
                  <Status value={review.status} />
                </div>
                {review.title && <h2 className="mt-3 font-semibold text-secondary-900">{review.title}</h2>}
                <p className="mt-1 max-w-prose whitespace-pre-line text-secondary-800">{review.content}</p>
                {review.moderation_note && <p className="mt-2 text-error-800">Hidden because: {review.moderation_note}</p>}
                <div className="mt-4 flex flex-wrap gap-2">
                  {review.status !== 'published' && (
                    <ActionForm action={decideReview} submit="Publish" submitProps={{ size: 'sm' }}>{id}<input type="hidden" name="status" value="published" /></ActionForm>
                  )}
                  {review.status !== 'hidden' && (
                    <ReasonButton action={decideReview} label="Hide" title="Hide this review" question="Why is it being hidden?" hint="Kept with the review for other admins.">
                      {id}<input type="hidden" name="status" value="hidden" />
                    </ReasonButton>
                  )}
                </div>
              </Row>
            )
          })}
        </Rows>
      )}
      <Pager base={BASE} filters={filters} loaded={reviews.length} />
    </>
  )
}

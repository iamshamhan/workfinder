import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cancelJob, completeJob } from '@/app/dashboard/customer/actions'
import { ActionForm } from '@/components/dashboard/ActionForm'
import { QuoteCard } from '@/components/dashboard/customer/QuoteCard'
import { ReviewForm } from '@/components/dashboard/customer/ReviewForm'
import { JobDetails } from '@/components/dashboard/JobDetails'
import { Empty, PageHeader, Rows, Section, Status } from '@/components/dashboard/kit'
import { ReviewList } from '@/components/marketplace/ProviderDetails'
import { ProviderCard } from '@/components/marketplace/ProviderCard'
import { requireRole } from '@/lib/auth/session'
import { JOB_SELECT, QUOTE_SELECT, type CustomerQuote, type JobWithCategory } from '@/lib/dashboard/queries'
import type { ProviderProfile, Review } from '@/types'

export const metadata: Metadata = { title: 'Job' }

const ORDER = ['accepted', 'pending', 'rejected', 'expired', 'withdrawn']

export default async function JobPage({ params }: PageProps<'/dashboard/customer/job-requests/[id]'>) {
  const { id } = await params
  const { supabase, user } = await requireRole('customer')
  const [jobResult, quoteResult, reviewResult] = await Promise.all([
    supabase.from('job_requests').select(JOB_SELECT).eq('id', id).eq('customer_id', user.id).maybeSingle(),
    supabase.from('quotations').select(QUOTE_SELECT).eq('job_request_id', id).order('amount'),
    supabase.from('reviews').select('*').eq('job_request_id', id).eq('customer_id', user.id).maybeSingle(),
  ])
  // 22P02: the address does not hold a real id.
  if (jobResult.error?.code === '22P02') notFound()
  const error = jobResult.error ?? quoteResult.error ?? reviewResult.error
  if (error) throw error
  if (!jobResult.data) notFound()

  const job = jobResult.data as unknown as JobWithCategory
  const quotes = (quoteResult.data as unknown as CustomerQuote[]).sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status))
  const review = reviewResult.data as Review | null
  const hired = quotes.find((quote) => quote.status === 'accepted')?.provider
  const isOpen = ['open', 'receiving_offers'].includes(job.status)

  let suggested: ProviderProfile[] = []
  if (isOpen && quotes.length === 0) {
    const { data } = await supabase
      .from('provider_profiles').select('*').eq('verification_status', 'verified').eq('main_category_id', job.category_id)
      .order('rating', { ascending: false }).limit(3)
    suggested = data ?? []
  }

  return (
    <>
      <PageHeader title={job.title} description={<Status value={job.status} />} back={{ href: '/dashboard/customer/job-requests', label: 'My jobs' }} />

      {job.status === 'completed' && hired && (
        <Section title={review ? 'Your review' : 'Write a review'} className="scroll-mt-24">
          <div id="review" className="scroll-mt-24">
            {review ? (
              <>
                {review.status === 'pending' && <p className="text-secondary-600">We are checking your review. It will be published after that.</p>}
                <ReviewList reviews={[review]} />
              </>
            ) : (
              <ReviewForm jobId={job.id} providerId={hired.id} providerName={hired.business_name} />
            )}
          </div>
        </Section>
      )}

      <Section title={quotes.length ? `Quotations (${quotes.length})` : 'Quotations'}>
        {quotes.length ? (
          <Rows>{quotes.map((quote) => <QuoteCard key={quote.id} quote={quote} />)}</Rows>
        ) : isOpen ? (
          <Empty title="No quotations yet">Verified providers in this trade can see your job. We will notify you when one sends a price.</Empty>
        ) : (
          <p className="text-secondary-600">Nobody sent a quotation for this job.</p>
        )}
      </Section>

      {suggested.length > 0 && (
        <Section title="You can also contact these providers">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {suggested.map((provider) => <ProviderCard key={provider.id} provider={provider} category={job.category} />)}
          </div>
        </Section>
      )}

      <Section title="The job">
        <JobDetails job={job} supabase={supabase} />
      </Section>

      {!['completed', 'cancelled'].includes(job.status) && (
        <div className="mt-10 flex flex-wrap gap-3 border-t border-secondary-200 pt-6">
          {job.status === 'in_progress' && (
            <ActionForm action={completeJob} submit="Mark as done" confirm="Is the work finished? You can write a review after this.">
              <input type="hidden" name="id" value={job.id} />
            </ActionForm>
          )}
          <ActionForm
            action={cancelJob}
            submit="Cancel job"
            submitProps={{ variant: 'ghost' }}
            confirm="Cancel this job? Providers will no longer be able to send quotations, and you can't open it again."
          >
            <input type="hidden" name="id" value={job.id} />
          </ActionForm>
        </div>
      )}
    </>
  )
}

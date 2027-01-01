import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { JobDetails } from '@/components/dashboard/JobDetails'
import { PageHeader, Rows, Section, Status } from '@/components/dashboard/kit'
import { ProviderQuoteCard } from '@/components/dashboard/provider/ProviderQuoteCard'
import { QuoteForm } from '@/components/dashboard/provider/QuoteForm'
import { requireProvider } from '@/lib/auth/session'
import { PROVIDER_JOB_SELECT, type ProviderQuote } from '@/lib/dashboard/queries'
import type { Quotation } from '@/types'

export const metadata: Metadata = { title: 'Job' }

export default async function ProviderJobPage({ params }: PageProps<'/dashboard/provider/job-requests/[id]'>) {
  const { id } = await params
  const { supabase, provider } = await requireProvider()
  const [jobResult, quoteResult] = await Promise.all([
    supabase.from('job_requests').select(PROVIDER_JOB_SELECT).eq('id', id).maybeSingle(),
    supabase.from('quotations').select('*').eq('job_request_id', id).eq('provider_id', provider.id).maybeSingle(),
  ])
  // 22P02: the address does not hold a real id.
  if (jobResult.error?.code === '22P02') notFound()
  const error = jobResult.error ?? quoteResult.error
  if (error) throw error
  if (!jobResult.data) notFound()

  const job = jobResult.data as unknown as NonNullable<ProviderQuote['job']>
  const quote = quoteResult.data as Quotation | null
  const isOpen = ['open', 'receiving_offers'].includes(job.status)

  return (
    <>
      <PageHeader title={job.title} description={<Status value={job.status} />} back={{ href: '/dashboard/provider/job-requests', label: 'Find jobs' }} />
      <Section title="The job"><JobDetails job={job} supabase={supabase} /></Section>
      {quote && (
        <Section title="Your quotation">
          <Rows><ProviderQuoteCard quote={{ ...quote, job }} /></Rows>
        </Section>
      )}
      {isOpen && (!quote || quote.status === 'pending') && (
        <Section title={quote ? 'Change your quotation' : 'Send a quotation'}>
          <QuoteForm key={quote?.updated_at} jobId={job.id} quote={quote ?? undefined} />
        </Section>
      )}
      {!isOpen && !quote && <p className="mt-10 text-secondary-600">This job is no longer taking quotations.</p>}
    </>
  )
}

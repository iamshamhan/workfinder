import type { Metadata } from 'next'
import Link from 'next/link'
import { Empty, PageHeader, Row, Rows, Section, Status } from '@/components/dashboard/kit'
import { JobRow } from '@/components/dashboard/provider/JobRow'
import { ProviderQuoteCard } from '@/components/dashboard/provider/ProviderQuoteCard'
import { VerificationNotice } from '@/components/dashboard/provider/VerificationNotice'
import { Button } from '@/components/ui/Button'
import { requireProvider } from '@/lib/auth/session'
import { JOB_SELECT, PROVIDER_QUOTE_SELECT, type JobWithCategory, type ProviderQuote } from '@/lib/dashboard/queries'
import { formatDate } from '@/lib/utils'
import type { Enquiry } from '@/types'

export const metadata: Metadata = { title: 'Dashboard' }

const linkClass = 'font-semibold text-primary-700 underline underline-offset-4'

export default async function ProviderOverview() {
  const { supabase, provider } = await requireProvider()
  const verified = provider.verification_status === 'verified'
  const [enquiries, quotes, listings, jobs] = await Promise.all([
    supabase
      .from('enquiries').select('*, customer:profiles!enquiries_customer_id_fkey (full_name)')
      .eq('provider_id', provider.id).in('status', ['new', 'read']).order('created_at', { ascending: false }).limit(5),
    supabase.from('quotations').select(PROVIDER_QUOTE_SELECT).eq('provider_id', provider.id).order('created_at', { ascending: false }),
    supabase.from('service_listings').select('id', { count: 'exact', head: true }).eq('provider_id', provider.id),
    supabase.from('job_requests').select(JOB_SELECT).in('status', ['open', 'receiving_offers']).order('created_at', { ascending: false }).limit(20),
  ])
  const error = enquiries.error ?? quotes.error ?? listings.error ?? jobs.error
  if (error) throw error

  const allQuotes = quotes.data as unknown as ProviderQuote[]
  const quoted = new Set(allQuotes.map((quote) => quote.job_request_id))
  const newJobs = (jobs.data as unknown as JobWithCategory[]).filter((job) => !quoted.has(job.id))
  const current = allQuotes.filter((quote) => quote.status === 'accepted' && quote.job?.status === 'in_progress')
  const waiting = enquiries.data as unknown as (Enquiry & { customer: { full_name: string | null } | null })[]

  return (
    <>
      <PageHeader title={provider.business_name} action={<Button href={`/providers/${provider.id}`} variant="outline">See my page</Button>} />
      <VerificationNotice provider={provider} />

      {waiting.length > 0 && (
        <Section title="Enquiries to answer" action={<Link href="/dashboard/provider/enquiries" className={linkClass}>All enquiries</Link>}>
          <Rows>
            {waiting.map((enquiry) => (
              <Row key={enquiry.id} className="relative hover:bg-secondary-50">
                <div className="flex items-start justify-between gap-3">
                  <Link href="/dashboard/provider/enquiries" className="font-semibold text-secondary-900 after:absolute after:inset-0">{enquiry.subject}</Link>
                  <Status value={enquiry.status} />
                </div>
                <p className="mt-1 text-secondary-600">From {enquiry.customer?.full_name ?? 'a customer'}, {formatDate(enquiry.created_at)}</p>
              </Row>
            ))}
          </Rows>
        </Section>
      )}

      {current.length > 0 && (
        <Section title="Jobs you won">
          <Rows>{current.map((quote) => <ProviderQuoteCard key={quote.id} quote={quote} />)}</Rows>
        </Section>
      )}

      {verified && (
        <Section title="New jobs in your trade" action={newJobs.length > 4 && <Link href="/dashboard/provider/job-requests" className={linkClass}>See all</Link>}>
          {newJobs.length ? (
            <Rows>{newJobs.slice(0, 4).map((job) => <JobRow key={job.id} job={job} />)}</Rows>
          ) : (
            <p className="text-secondary-600">No new jobs right now. They appear here as soon as a customer posts one.</p>
          )}
        </Section>
      )}

      {listings.count === 0 && (
        <Section title="Your services">
          <Empty title="Add your first service" action={<Button href="/dashboard/provider/listings/new">Add a service</Button>}>
            Services are what customers find when they search. Add one for each kind of work you do.
          </Empty>
        </Section>
      )}
    </>
  )
}

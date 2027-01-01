import type { Metadata } from 'next'
import { Empty, FilterTabs, PageHeader, Rows } from '@/components/dashboard/kit'
import { JobRow } from '@/components/dashboard/provider/JobRow'
import { VerificationNotice } from '@/components/dashboard/provider/VerificationNotice'
import { requireProvider } from '@/lib/auth/session'
import { JOB_SELECT, type JobWithCategory } from '@/lib/dashboard/queries'
import { first } from '@/lib/utils'

export const metadata: Metadata = { title: 'Find jobs' }

export default async function FindJobsPage({ searchParams }: PageProps<'/dashboard/provider/job-requests'>) {
  const { supabase, provider } = await requireProvider()
  const area = first((await searchParams).area) === 'mine' ? 'mine' : ''
  const districts = [...new Set([provider.district, ...provider.service_coverage])].filter((id): id is string => !!id)

  let query = supabase.from('job_requests').select(JOB_SELECT).in('status', ['open', 'receiving_offers'])
  if (area) query = query.in('district', districts)
  const [jobs, quotes] = await Promise.all([
    query.order('created_at', { ascending: false }).limit(100),
    supabase.from('quotations').select('job_request_id').eq('provider_id', provider.id),
  ])
  const error = jobs.error ?? quotes.error
  if (error) throw error
  const quoted = new Set(quotes.data!.map((quote) => quote.job_request_id))
  const open = (jobs.data as unknown as JobWithCategory[]).filter((job) => !quoted.has(job.id))

  return (
    <>
      <PageHeader title="Find jobs" description="Jobs in your trades that are still taking quotations. The ones you have quoted for are under My quotations." />
      <VerificationNotice provider={provider} />
      {provider.verification_status === 'verified' && (
        <>
          {districts.length > 0 && (
            <FilterTabs base="/dashboard/provider/job-requests" name="area" current={area} options={[['', 'Everywhere'], ['mine', 'Where I work']]} />
          )}
          {open.length ? (
            <Rows>{open.map((job) => <JobRow key={job.id} job={job} />)}</Rows>
          ) : (
            <Empty title="No new jobs right now">
              {area ? 'Look at jobs everywhere, or add districts to your business profile.' : 'New jobs appear here as soon as customers post them. Adding more trades to your business profile shows you more.'}
            </Empty>
          )}
        </>
      )}
    </>
  )
}

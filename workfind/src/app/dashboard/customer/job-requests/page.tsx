import type { Metadata } from 'next'
import { JobRow, type JobWithQuotes } from '@/components/dashboard/customer/JobRow'
import { Empty, FilterTabs, PageHeader, Rows } from '@/components/dashboard/kit'
import { Button } from '@/components/ui/Button'
import { requireRole } from '@/lib/auth/session'
import { first } from '@/lib/utils'

export const metadata: Metadata = { title: 'My jobs' }

const GROUPS: Record<string, string[]> = {
  quoting: ['open', 'receiving_offers'],
  in_progress: ['in_progress'],
  completed: ['completed'],
  cancelled: ['cancelled'],
}

export default async function JobsPage({ searchParams }: PageProps<'/dashboard/customer/job-requests'>) {
  const { supabase, user } = await requireRole('customer')
  const status = first((await searchParams).status)
  let query = supabase.from('job_requests').select('*, quotations (id)').eq('customer_id', user.id)
  if (GROUPS[status]) query = query.in('status', GROUPS[status])
  const { data, error } = await query.order('created_at', { ascending: false })
  if (error) throw error
  const jobs = data as JobWithQuotes[]
  const postButton = <Button href="/dashboard/customer/job-requests/new">Post a job</Button>

  return (
    <>
      <PageHeader title="My jobs" action={postButton} />
      <FilterTabs
        base="/dashboard/customer/job-requests"
        current={GROUPS[status] ? status : ''}
        options={[['', 'All'], ['quoting', 'Getting quotes'], ['in_progress', 'In progress'], ['completed', 'Done'], ['cancelled', 'Cancelled']]}
      />
      {jobs.length ? (
        <Rows>{jobs.map((job) => <JobRow key={job.id} job={job} />)}</Rows>
      ) : GROUPS[status] ? (
        <Empty title="No jobs here">Choose another filter to see the rest.</Empty>
      ) : (
        <Empty title="You haven't posted a job yet" action={postButton}>
          Describe the work once and verified providers in that trade send you their prices.
        </Empty>
      )}
    </>
  )
}

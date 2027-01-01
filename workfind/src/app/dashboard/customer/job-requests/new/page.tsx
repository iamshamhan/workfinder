import type { Metadata } from 'next'
import { JobForm } from '@/components/dashboard/customer/JobForm'
import { PageHeader } from '@/components/dashboard/kit'
import { requireRole } from '@/lib/auth/session'
import { getCategoryOptions } from '@/lib/dashboard/queries'
import { today } from '@/lib/labels'

export const metadata: Metadata = { title: 'Post a job' }

export default async function NewJobPage() {
  const { supabase, user } = await requireRole('customer')
  return (
    <>
      <PageHeader
        title="Post a job"
        description="Verified providers in this trade will see it and send you their prices. Posting is free, and you don't have to accept any of them."
        back={{ href: '/dashboard/customer/job-requests', label: 'My jobs' }}
      />
      <JobForm userId={user.id} categories={await getCategoryOptions(supabase)} minDate={today()} />
    </>
  )
}

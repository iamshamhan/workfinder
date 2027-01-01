import type { Metadata } from 'next'
import { DetailsForm } from '@/components/dashboard/customer/DetailsForm'
import { PageHeader } from '@/components/dashboard/kit'
import { AccountSection } from '@/components/dashboard/AccountSection'
import { requireRole } from '@/lib/auth/session'

export const metadata: Metadata = { title: 'My details' }

export default async function ProfilePage() {
  const { user, profile } = await requireRole('customer')
  return (
    <>
      <PageHeader title="My details" />
      <DetailsForm profile={profile} />
      <AccountSection email={user.email ?? profile.email} />
    </>
  )
}

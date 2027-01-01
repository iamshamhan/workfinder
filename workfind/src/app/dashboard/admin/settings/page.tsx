import type { Metadata } from 'next'
import { AccountSection } from '@/components/dashboard/AccountSection'
import { Facts, PageHeader, Section } from '@/components/dashboard/kit'
import { requireRole } from '@/lib/auth/session'

export const metadata: Metadata = { title: 'My account' }

export default async function AdminAccountPage() {
  const { user, profile } = await requireRole('admin')
  return (
    <>
      <PageHeader title="My account" />
      <Section title="You"><Facts items={[['Name', profile.full_name], ['Role', 'Admin']]} /></Section>
      <AccountSection email={user.email ?? profile.email} />
    </>
  )
}

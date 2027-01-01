import type { Metadata } from 'next'
import { AccountSection } from '@/components/dashboard/AccountSection'
import { PageHeader } from '@/components/dashboard/kit'
import { BusinessForm } from '@/components/dashboard/provider/BusinessForm'
import { VerificationNotice } from '@/components/dashboard/provider/VerificationNotice'
import { Button } from '@/components/ui/Button'
import { requireProvider } from '@/lib/auth/session'
import { getCategoryOptions } from '@/lib/dashboard/queries'

export const metadata: Metadata = { title: 'Business profile' }

export default async function BusinessProfilePage() {
  const { supabase, user, profile, provider } = await requireProvider()
  const [categories, chosen] = await Promise.all([
    getCategoryOptions(supabase),
    supabase.from('provider_categories').select('category_id').eq('provider_id', provider.id),
  ])
  if (chosen.error) throw chosen.error
  return (
    <>
      <PageHeader title="Business profile" action={<Button href={`/providers/${provider.id}`} variant="outline">See my page</Button>} />
      <VerificationNotice provider={provider} onProfile />
      <BusinessForm provider={provider} categories={categories} chosen={chosen.data.map((row) => row.category_id)} />
      <AccountSection email={user.email ?? profile.email} />
    </>
  )
}

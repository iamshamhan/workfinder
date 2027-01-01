import type { Metadata } from 'next'
import { PageHeader } from '@/components/dashboard/kit'
import { ListingForm } from '@/components/dashboard/provider/ListingForm'
import { requireProvider } from '@/lib/auth/session'
import { getCategoryOptions } from '@/lib/dashboard/queries'

export const metadata: Metadata = { title: 'Add a service' }

export default async function NewListingPage() {
  const { supabase, provider } = await requireProvider()
  return (
    <>
      <PageHeader
        title="Add a service"
        description="We check each service before it is shown. You will get a notification when it is published."
        back={{ href: '/dashboard/provider/listings', label: 'My services' }}
      />
      <ListingForm provider={provider} categories={await getCategoryOptions(supabase)} />
    </>
  )
}

import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PageHeader, Status } from '@/components/dashboard/kit'
import { ListingForm } from '@/components/dashboard/provider/ListingForm'
import { requireProvider } from '@/lib/auth/session'
import { getCategoryOptions } from '@/lib/dashboard/queries'
import type { ServiceListing } from '@/types'

export const metadata: Metadata = { title: 'Edit service' }

export default async function EditListingPage({ params }: PageProps<'/dashboard/provider/listings/[id]'>) {
  const { id } = await params
  const { supabase, provider } = await requireProvider()
  const [{ data, error }, categories] = await Promise.all([
    supabase
      .from('service_listings').select('*, images:listing_images (image_url, display_order)')
      .eq('id', id).eq('provider_id', provider.id).maybeSingle(),
    getCategoryOptions(supabase),
  ])
  if (error?.code === '22P02') notFound()
  if (error) throw error
  if (!data) notFound()
  const { images, ...listing } = data as ServiceListing & { images: { image_url: string; display_order: number }[] }
  const ordered = [...images].sort((a, b) => a.display_order - b.display_order).map((image) => image.image_url)
  const photos = [...new Set([listing.main_image_url, ...ordered])].filter((url): url is string => !!url)

  return (
    <>
      <PageHeader title="Edit service" description={<Status value={listing.status} />} back={{ href: '/dashboard/provider/listings', label: 'My services' }} />
      {listing.rejection_reason && ['rejected', 'suspended'].includes(listing.status) && (
        <p className="mb-8 max-w-2xl rounded-xl bg-error-50 p-4 text-error-800">{listing.rejection_reason}</p>
      )}
      <ListingForm provider={provider} categories={categories} listing={listing} photos={photos} />
    </>
  )
}

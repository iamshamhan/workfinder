import type { Metadata } from 'next'
import Link from 'next/link'
import { decideListing } from '@/app/dashboard/admin/actions'
import { ActionForm } from '@/components/dashboard/ActionForm'
import { ListTools, Pager } from '@/components/dashboard/admin/ListTools'
import { ReasonButton } from '@/components/dashboard/admin/ReasonButton'
import { Empty, PageHeader, Row, Rows, Status } from '@/components/dashboard/kit'
import { CatalogPhoto } from '@/components/marketplace/CatalogPhoto'
import { Button } from '@/components/ui/Button'
import { requireRole } from '@/lib/auth/session'
import { like, PAGE_SIZE, readFilters } from '@/lib/dashboard/admin'
import { DELIVERY_LABELS, placeName, priceLabel } from '@/lib/labels'
import { formatDate } from '@/lib/utils'
import type { ListingImage, ServiceListing } from '@/types'

export const metadata: Metadata = { title: 'Services' }

const BASE = '/dashboard/admin/listings'
const TABS: [string, string][] = [['', 'Waiting'], ['published', 'Published'], ['rejected', 'Not accepted'], ['suspended', 'Suspended'], ['all', 'All']]
type Listing = ServiceListing & {
  provider: { id: string; business_name: string; verification_status: string } | null
  category: { name: string; slug: string } | null
  images: Pick<ListingImage, 'image_url' | 'display_order'>[]
}

export default async function AdminListingsPage({ searchParams }: PageProps<'/dashboard/admin/listings'>) {
  const { supabase } = await requireRole('admin')
  const filters = await readFilters(searchParams, TABS)
  let query = supabase
    .from('service_listings')
    .select('*, provider:provider_profiles (id, business_name, verification_status), category:categories (name, slug), images:listing_images (image_url, display_order)')
  if (filters.id) query = query.eq('id', filters.id)
  else {
    if (filters.status !== 'all') query = query.eq('status', filters.status || 'pending_approval')
    if (filters.q) query = query.ilike('title', like(filters.q))
  }
  const { data, error } = await query.order('updated_at', { ascending: false }).range(...filters.range)
  if (error) throw error
  const listings = data as unknown as Listing[]

  return (
    <>
      <PageHeader title="Services" description="Nothing is shown to customers until you approve it." />
      <ListTools base={BASE} tabs={TABS} filters={filters} search="Search by name" />
      {listings.length === 0 ? (
        <Empty title={filters.status || filters.q || filters.id ? 'No services here' : 'No services are waiting'} />
      ) : (
        <Rows>
          {listings.slice(0, PAGE_SIZE).map((listing) => {
            const id = <input type="hidden" name="id" value={listing.id} />
            const photos = [...listing.images].sort((a, b) => a.display_order - b.display_order).filter((image) => image.image_url !== listing.main_image_url)
            return (
              <Row key={listing.id} className="flex flex-col gap-4 sm:flex-row">
                <div className="relative h-32 w-full shrink-0 overflow-hidden rounded-lg sm:h-24 sm:w-32">
                  <CatalogPhoto src={listing.main_image_url} alt="" slug={listing.category?.slug} sizes="(min-width: 640px) 128px, 100vw" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                    <h2 className="font-semibold text-secondary-900">{listing.title}</h2>
                    <Status value={listing.status} />
                  </div>
                  <p className="mt-0.5 text-secondary-600">
                    {listing.provider && <Link href={`/dashboard/admin/providers?id=${listing.provider.id}`} className="font-medium text-primary-700 hover:underline">{listing.provider.business_name}</Link>}
                    {listing.category && <>, {listing.category.name.toLowerCase()}</>}
                  </p>
                  <p className="mt-0.5 text-sm text-secondary-500">
                    {priceLabel(listing.price_amount, listing.pricing_type)}. {DELIVERY_LABELS[listing.location_type]}, {placeName(listing.city, listing.district)}. Changed {formatDate(listing.updated_at)}.
                  </p>
                  <p className="mt-3 max-w-prose whitespace-pre-line text-secondary-800">{listing.description}</p>
                  {photos.length > 0 && (
                    <p className="mt-2 flex flex-wrap gap-x-4 text-sm">
                      {photos.map((photo, index) => (
                        <a key={photo.image_url} href={photo.image_url} target="_blank" rel="noopener noreferrer" className="text-primary-700 underline underline-offset-4">Photo {index + 2}</a>
                      ))}
                    </p>
                  )}
                  {listing.rejection_reason && <p className="mt-2 max-w-prose text-error-800">{listing.rejection_reason}</p>}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {['pending_approval', 'rejected', 'suspended'].includes(listing.status) && (
                      <ActionForm action={decideListing} submit="Approve" submitProps={{ size: 'sm' }}>{id}<input type="hidden" name="status" value="published" /></ActionForm>
                    )}
                    {listing.status === 'pending_approval' && (
                      <ReasonButton action={decideListing} label="Don't accept" title={`Don't accept "${listing.title}"`} question="What should the provider change?" hint="The provider sees this.">
                        {id}<input type="hidden" name="status" value="rejected" />
                      </ReasonButton>
                    )}
                    {listing.status === 'published' && (
                      <>
                        <Button href={`/services/${listing.id}`} size="sm" variant="outline">View</Button>
                        <ReasonButton action={decideListing} label="Suspend" title={`Suspend "${listing.title}"`} question="Why is it being suspended?" hint="The provider sees this.">
                          {id}<input type="hidden" name="status" value="suspended" />
                        </ReasonButton>
                      </>
                    )}
                  </div>
                </div>
              </Row>
            )
          })}
        </Rows>
      )}
      <Pager base={BASE} filters={filters} loaded={listings.length} />
    </>
  )
}

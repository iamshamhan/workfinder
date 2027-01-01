import type { Metadata } from 'next'
import Link from 'next/link'
import { copyListing, deleteListing, hideListing, submitListing } from '@/app/dashboard/provider/actions'
import { ActionForm } from '@/components/dashboard/ActionForm'
import { Empty, FilterTabs, PageHeader, Row, Rows, Status } from '@/components/dashboard/kit'
import { CatalogPhoto } from '@/components/marketplace/CatalogPhoto'
import { Button } from '@/components/ui/Button'
import { requireProvider } from '@/lib/auth/session'
import { priceLabel } from '@/lib/labels'
import { first } from '@/lib/utils'
import type { ServiceListing } from '@/types'

export const metadata: Metadata = { title: 'My services' }

const TABS: [string, string][] = [['', 'All'], ['published', 'Published'], ['pending_approval', 'Waiting'], ['draft', 'Drafts'], ['rejected', 'Not accepted'], ['archived', 'Hidden']]
type Listing = ServiceListing & { category: { name: string; slug: string } | null }
const ghost = { size: 'sm', variant: 'ghost' } as const

export default async function ListingsPage({ searchParams }: PageProps<'/dashboard/provider/listings'>) {
  const { supabase, provider } = await requireProvider()
  const wanted = first((await searchParams).status)
  const status = TABS.some(([value]) => value === wanted) ? wanted : ''
  let query = supabase.from('service_listings').select('*, category:categories (name, slug)').eq('provider_id', provider.id)
  if (status) query = query.eq('status', status)
  const { data, error } = await query.order('created_at', { ascending: false })
  if (error) throw error
  const listings = data as unknown as Listing[]
  const addButton = <Button href="/dashboard/provider/listings/new">Add a service</Button>

  return (
    <>
      <PageHeader title="My services" action={addButton} />
      <FilterTabs base="/dashboard/provider/listings" current={status} options={TABS} />
      {listings.length === 0 ? (
        status ? <Empty title="No services here">Choose another filter to see the rest.</Empty> : (
          <Empty title="Add your first service" action={addButton}>Services are what customers find when they search. Add one for each kind of work you do.</Empty>
        )
      ) : (
        <Rows>
          {listings.map((listing) => {
            const id = <input type="hidden" name="id" value={listing.id} />
            return (
              <Row key={listing.id} className="flex gap-4">
                <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-lg sm:h-24 sm:w-32">
                  <CatalogPhoto src={listing.main_image_url} alt="" slug={listing.category?.slug} sizes="128px" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                    <h2 className="font-semibold text-secondary-900">
                      <Link href={`/dashboard/provider/listings/${listing.id}`} className="hover:underline">{listing.title}</Link>
                    </h2>
                    <Status value={listing.status} />
                  </div>
                  <p className="mt-0.5 text-secondary-600">{priceLabel(listing.price_amount, listing.pricing_type)}</p>
                  {listing.status === 'published' && (
                    <p className="mt-0.5 text-sm text-secondary-500">Seen {listing.view_count} times, {listing.enquiry_count} {listing.enquiry_count === 1 ? 'enquiry' : 'enquiries'}</p>
                  )}
                  {['rejected', 'suspended'].includes(listing.status) && listing.rejection_reason && (
                    <p className="mt-2 max-w-prose text-error-800">{listing.rejection_reason}</p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-1">
                    {listing.status !== 'suspended' && <Button href={`/dashboard/provider/listings/${listing.id}`} size="sm" variant="outline">Edit</Button>}
                    {listing.status === 'published' && <Button href={`/services/${listing.id}`} {...ghost}>View</Button>}
                    {['draft', 'archived'].includes(listing.status) && <ActionForm action={submitListing} submit="Send for approval" submitProps={ghost}>{id}</ActionForm>}
                    {['published', 'pending_approval'].includes(listing.status) && (
                      <ActionForm action={hideListing} submit="Hide" submitProps={ghost} confirm={`Hide "${listing.title}"? We will check it again before it can be shown.`}>{id}</ActionForm>
                    )}
                    <ActionForm action={copyListing} submit="Copy" submitProps={ghost}>{id}</ActionForm>
                    <ActionForm action={deleteListing} submit="Delete" submitProps={ghost} confirm={`Delete "${listing.title}"? This can't be undone.`}>{id}</ActionForm>
                  </div>
                </div>
              </Row>
            )
          })}
        </Rows>
      )}
    </>
  )
}

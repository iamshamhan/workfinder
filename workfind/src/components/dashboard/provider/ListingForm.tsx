'use client'

import { useRef, useState } from 'react'
import { X } from 'lucide-react'
import { finishListing, saveListing } from '@/app/dashboard/provider/actions'
import { ActionForm } from '@/components/dashboard/ActionForm'
import { CategoryFields, CheckboxGroup, LocationFields, PhotoField, type CategoryOption } from '@/components/dashboard/fields'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { SRI_LANKAN_DISTRICTS } from '@/constants/sri-lanka'
import { DELIVERY_LABELS, PRICING_LABELS, toOptions } from '@/lib/labels'
import { upload } from '@/lib/upload'
import type { ProviderProfile, ServiceListing } from '@/types'

const MAX_PHOTOS = 8

export function ListingForm({
  provider,
  categories,
  listing,
  photos = [],
}: {
  provider: Pick<ProviderProfile, 'main_category_id' | 'district' | 'city' | 'service_coverage'>
  categories: CategoryOption[]
  listing?: ServiceListing
  photos?: string[]
}) {
  const [pricing, setPricing] = useState<string>(listing?.pricing_type ?? 'starting_from')
  const [kept, setKept] = useState(photos)
  const [added, setAdded] = useState<File[]>([])
  // Kept between tries, so a second attempt carries on instead of starting a new service.
  const sent = useRef({ id: listing?.id, urls: new Map<File, string>() })
  const hasPrice = !['negotiable', 'quotation'].includes(pricing)
  const canSend = !listing || ['draft', 'rejected', 'archived'].includes(listing.status)

  async function save(data: FormData) {
    if (sent.current.id) data.set('id', sent.current.id)
    const result = await saveListing(data)
    if (result.error !== undefined) return { error: result.error }
    sent.current.id = result.id
    try {
      for (const file of added) {
        if (!sent.current.urls.has(file)) sent.current.urls.set(file, (await upload('listing-images', result.id, file)).url)
      }
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'The photos were not uploaded. Try again.' }
    }
    return finishListing(result.id, [...kept, ...added.map((file) => sent.current.urls.get(file)!)], canSend && data.get('intent') !== 'draft')
  }

  return (
    <ActionForm
      action={save}
      submit={canSend ? 'Send for approval' : 'Save changes'}
      submitProps={{ size: 'lg' }}
      extra={canSend && <Button type="submit" name="intent" value="draft" variant="outline" size="lg">Save as draft</Button>}
      className="max-w-2xl space-y-6"
    >
      <Input name="title" label="Name of the service" required minLength={5} maxLength={100} placeholder="Bathroom leak repairs" defaultValue={listing?.title} />
      <CategoryFields categories={categories} category={listing?.category_id ?? provider.main_category_id ?? ''} subcategory={listing?.subcategory_id} />
      <Textarea
        name="description" label="Describe it" required minLength={50} maxLength={5000} rows={7} defaultValue={listing?.description}
        placeholder="What you do, what is included, and how a job usually goes"
      />
      <div>
        {kept.length > 0 && (
          <ul className="mb-4 flex flex-wrap gap-4" aria-label="Current photos">
            {kept.map((url, index) => (
              <li key={url} className="relative h-24 w-24">
                {/* eslint-disable-next-line @next/next/no-img-element -- a small preview of the provider's own photo */}
                <img src={url} alt={`Photo ${index + 1}`} className="h-full w-full rounded-lg object-cover" />
                <button
                  type="button"
                  onClick={() => setKept(kept.filter((item) => item !== url))}
                  aria-label={`Remove photo ${index + 1}`}
                  className="absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full border border-secondary-300 bg-white text-secondary-800"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <PhotoField label={kept.length ? 'More photos' : 'Photos of your work'} files={added} onChange={setAdded} max={MAX_PHOTOS - kept.length} hint="The first photo is the one customers see in search." />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Select name="pricing_type" label="How you charge" value={pricing} onChange={setPricing} options={toOptions(PRICING_LABELS)} />
        {hasPrice && <Input name="price_amount" label="Price in rupees" type="number" inputMode="numeric" min={1} step="any" required defaultValue={listing?.price_amount ?? ''} />}
      </div>
      <Select name="location_type" label="Where the work happens" defaultValue={listing?.location_type ?? 'customer_location'} options={toOptions(DELIVERY_LABELS)} />
      <LocationFields required district={listing ? listing.district : provider.district} city={listing ? listing.city : provider.city} />
      <CheckboxGroup
        legend="Other districts you travel to (optional)" name="service_coverage"
        options={SRI_LANKAN_DISTRICTS.map((d) => ({ value: d.id, label: d.name }))}
        selected={listing ? listing.service_coverage : provider.service_coverage}
      />
      <Input name="experience_required" label="Your experience or qualifications (optional)" maxLength={200} placeholder="NVQ level 4, 12 years in the trade" defaultValue={listing?.experience_required ?? ''} />
      <Input name="tags" label="Words people might search for (optional)" maxLength={300} placeholder="tap, shower, water pump" hint="Separate them with commas." defaultValue={listing?.tags.join(', ')} />
      {listing?.status === 'published' && <p className="text-secondary-600">If you change the name, description, category or main photo, we check the service again before it is shown.</p>}
    </ActionForm>
  )
}

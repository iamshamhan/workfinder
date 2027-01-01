import Link from 'next/link'
import { BadgeCheck, MapPin } from 'lucide-react'
import type { CatalogListing } from '@/lib/catalog'
import { placeName, priceLabel } from '@/lib/labels'
import { CatalogPhoto } from './CatalogPhoto'
import { Rating } from './Rating'

export function ListingCard({ listing }: { listing: CatalogListing }) {
  const { provider } = listing
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-secondary-200 bg-white transition-colors hover:border-primary-600">
      <div className="relative aspect-[3/2] bg-secondary-100">
        <CatalogPhoto
          src={listing.main_image_url}
          alt=""
          slug={listing.category?.slug}
          sizes="(min-width: 1280px) 290px, (min-width: 640px) 50vw, 100vw"
        />
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-semibold leading-snug text-secondary-900 group-hover:text-primary-700">
          <Link href={`/services/${listing.id}`} className="after:absolute after:inset-0">
            {listing.title}
          </Link>
        </h3>
        {provider && (
          <p className="mt-1 flex items-center gap-1 text-sm text-secondary-600">
            <span className="truncate">{provider.business_name}</span>
            {provider.verification_status === 'verified' && (
              <BadgeCheck className="h-4 w-4 shrink-0 text-primary-600" aria-label="Verified" />
            )}
          </p>
        )}
        <p className="mt-1 flex items-center gap-1 text-sm text-secondary-500">
          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {placeName(listing.city, listing.district) || 'Anywhere in Sri Lanka'}
        </p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-4">
          <p className="font-semibold text-secondary-900">
            {priceLabel(listing.price_amount, listing.pricing_type, listing.price_currency)}
          </p>
          {provider && <Rating value={provider.rating} count={provider.review_count} />}
        </div>
      </div>
    </article>
  )
}

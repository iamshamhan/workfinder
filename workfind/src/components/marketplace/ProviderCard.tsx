import Link from 'next/link'
import { BadgeCheck, MapPin } from 'lucide-react'
import type { ProviderProfile } from '@/types'
import { placeName } from '@/lib/labels'
import { CatalogPhoto } from './CatalogPhoto'
import { Rating } from './Rating'

export function ProviderCard({
  provider,
  category,
}: {
  provider: ProviderProfile
  category?: { name: string; slug: string } | null
}) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-secondary-200 bg-white transition-colors hover:border-primary-600">
      <div className="relative aspect-[3/2] bg-secondary-100">
        <CatalogPhoto
          src={provider.cover_image_url}
          alt=""
          slug={category?.slug}
          sizes="(min-width: 1024px) 290px, (min-width: 640px) 50vw, 100vw"
        />
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-semibold leading-snug text-secondary-900 group-hover:text-primary-700">
          <Link href={`/providers/${provider.id}`} className="after:absolute after:inset-0">
            {provider.business_name}
          </Link>
          {provider.verification_status === 'verified' && (
            <BadgeCheck className="ml-1 inline h-4 w-4 align-[-2px] text-primary-600" aria-label="Verified" />
          )}
        </h3>
        {category && <p className="mt-1 text-sm text-secondary-600">{category.name}</p>}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-4 text-sm text-secondary-500">
          <span className="flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            {placeName(provider.city, provider.district) || 'Sri Lanka'}
          </span>
          <Rating value={provider.rating} count={provider.review_count} />
        </div>
      </div>
    </article>
  )
}

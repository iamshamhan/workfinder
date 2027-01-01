import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { BadgeCheck } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { CatalogPhoto } from '@/components/marketplace/CatalogPhoto'
import { ContactPanel } from '@/components/marketplace/ContactPanel'
import { CountView } from '@/components/marketplace/CountView'
import { ListingCard } from '@/components/marketplace/ListingCard'
import { ReviewList } from '@/components/marketplace/ProviderDetails'
import { Rating } from '@/components/marketplace/Rating'
import { ReportButton } from '@/components/marketplace/ReportButton'
import { SampleNotice } from '@/components/marketplace/SampleNotice'
import { getListing, getProviderReviews, isSampleCatalogue, searchListings } from '@/lib/catalog'
import { DELIVERY_LABELS, districtName, placeName, priceLabel, PRICING_LABELS } from '@/lib/labels'

type Props = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const listing = await getListing((await params).id)
  if (!listing) return { title: 'Service not found' }
  return {
    title: listing.title,
    description: listing.description.slice(0, 160),
    openGraph: { title: listing.title, images: listing.main_image_url ? [listing.main_image_url] : [] },
  }
}

export default async function ServicePage({ params }: Props) {
  const listing = await getListing((await params).id)
  if (!listing) notFound()
  const { provider, category } = listing
  const sample = await isSampleCatalogue()

  const [reviews, similar] = await Promise.all([
    provider ? getProviderReviews(provider.id, 10) : [],
    category ? searchListings({ category: category.slug, limit: 5 }) : null,
  ])
  const others = (similar?.listings ?? []).filter((item) => item.id !== listing.id).slice(0, 4)

  const photos = (listing.images ?? [])
    .sort((a, b) => a.display_order - b.display_order)
    .map((image) => image.image_url)
    .filter((url) => url !== listing.main_image_url)

  const facts = [
    ['How they charge', PRICING_LABELS[listing.pricing_type]],
    ['Where the work happens', DELIVERY_LABELS[listing.location_type]],
    ['Based in', placeName(listing.city, listing.district)],
    ['Also covers', (listing.service_coverage ?? []).filter((d) => d !== listing.district).map(districtName).join(', ')],
    ['Experience', listing.experience_required],
  ].filter((fact): fact is [string, string] => !!fact[1])

  return (
    <>
      <SampleNotice />
      {!sample && <CountView type="listing" id={listing.id} />}
      <div className="container py-6 md:py-10">
        <nav aria-label="Breadcrumb" className="flex flex-wrap gap-x-2 text-secondary-500">
          <Link href="/browse" className="hover:text-secondary-900 hover:underline">All services</Link>
          {category && (
            <>
              <span aria-hidden="true">/</span>
              <Link href={`/categories/${category.slug}`} className="hover:text-secondary-900 hover:underline">{category.name}</Link>
            </>
          )}
        </nav>

        <div className="mt-5 grid gap-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-12">
          <div>
            <h1 className="text-3xl font-bold leading-tight tracking-tight text-secondary-900 md:text-4xl">{listing.title}</h1>
            <div className="relative mt-5 aspect-[16/9] overflow-hidden rounded-xl bg-secondary-100">
              <CatalogPhoto src={listing.main_image_url} alt={listing.title} slug={category?.slug} sizes="(min-width: 1024px) 800px, 100vw" priority />
            </div>
            {photos.length > 0 && (
              <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
                {photos.map((photo, index) => (
                  <li key={photo}>
                    <a href={photo} target="_blank" rel="noopener noreferrer" className="relative block aspect-[4/3] overflow-hidden rounded-lg bg-secondary-100">
                      <Image src={photo} alt={`${listing.title}, photo ${index + 2}`} fill sizes="200px" className="object-cover" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <aside className="lg:row-span-2">
            <div className="rounded-xl border border-secondary-200 p-5 lg:sticky lg:top-24">
              <p className="text-2xl font-bold text-secondary-900">
                {priceLabel(listing.price_amount, listing.pricing_type, listing.price_currency)}
              </p>
              {provider && (
                <>
                  <Link href={`/providers/${provider.id}`} className="group my-5 flex items-center gap-3 border-y border-secondary-200 py-4">
                    <Avatar src={provider.business_logo_url} fallback={provider.business_name} size="lg" shape="square" />
                    <span className="min-w-0">
                      <span className="block font-semibold text-secondary-900 group-hover:text-primary-700 group-hover:underline">
                        {provider.business_name}
                        {provider.verification_status === 'verified' && (
                          <BadgeCheck className="ml-1 inline h-4 w-4 align-[-2px] text-primary-600" aria-label="Verified" />
                        )}
                      </span>
                      <Rating value={provider.rating} count={provider.review_count} />
                    </span>
                  </Link>
                  <ContactPanel provider={provider} listing={{ id: listing.id, title: listing.title }} />
                  <div className="-ml-3 mt-3"><ReportButton type="listing" id={listing.id} what="this service" /></div>
                </>
              )}
            </div>
          </aside>

          <div>
            <h2 className="text-xl font-semibold text-secondary-900">About this service</h2>
            <p className="mt-3 max-w-prose whitespace-pre-line leading-relaxed text-secondary-700">{listing.description}</p>
            <dl className="mt-8 border-t border-secondary-200">
              {facts.map(([label, value]) => (
                <div key={label} className="grid gap-x-6 border-b border-secondary-200 py-3 sm:grid-cols-[13rem_1fr]">
                  <dt className="text-secondary-500">{label}</dt>
                  <dd className="font-medium text-secondary-900">{value}</dd>
                </div>
              ))}
            </dl>
            {provider && (
              <section className="mt-10">
                <h2 className="text-xl font-semibold text-secondary-900">Reviews of {provider.business_name}</h2>
                <ReviewList reviews={reviews} />
              </section>
            )}
          </div>
        </div>

        {others.length > 0 && category && (
          <section className="mt-12 border-t border-secondary-200 pt-10">
            <h2 className="text-xl font-semibold text-secondary-900">More {category.name.toLowerCase()} services</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {others.map((item) => <ListingCard key={item.id} listing={item} />)}
            </div>
          </section>
        )}
      </div>
    </>
  )
}

import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BadgeCheck, MapPin } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { CatalogPhoto } from '@/components/marketplace/CatalogPhoto'
import { ContactPanel } from '@/components/marketplace/ContactPanel'
import { CountView } from '@/components/marketplace/CountView'
import { ListingCard } from '@/components/marketplace/ListingCard'
import { ProviderCard } from '@/components/marketplace/ProviderCard'
import { OpeningHours, ReviewList } from '@/components/marketplace/ProviderDetails'
import { Rating } from '@/components/marketplace/Rating'
import { ReportButton } from '@/components/marketplace/ReportButton'
import { SampleNotice } from '@/components/marketplace/SampleNotice'
import { SaveButton } from '@/components/marketplace/SaveButton'
import { getProvider, getProviderReviews, getTopProviders, isSampleCatalogue, searchListings } from '@/lib/catalog'
import { DELIVERY_LABELS, districtName, placeName } from '@/lib/labels'

type Props = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const provider = await getProvider((await params).id)
  if (!provider) return { title: 'Provider not found' }
  return {
    title: provider.business_name,
    description: provider.short_intro ?? undefined,
    openGraph: { title: provider.business_name, images: provider.cover_image_url ? [provider.cover_image_url] : [] },
  }
}

export default async function ProviderPage({ params }: Props) {
  const provider = await getProvider((await params).id)
  if (!provider) notFound()
  const { category } = provider
  const sample = await isSampleCatalogue()

  const [services, reviews, similar] = await Promise.all([
    searchListings({ provider: provider.id, limit: 12 }),
    getProviderReviews(provider.id),
    category ? getTopProviders({ categoryId: category.id, exclude: provider.id }) : [],
  ])

  const facts = [
    ['Experience', provider.years_experience ? `${provider.years_experience} years` : ''],
    ['Languages', (provider.languages ?? []).join(', ')],
    ['Works', (provider.service_delivery_types ?? []).map((type) => DELIVERY_LABELS[type]).join(', ')],
    ['Covers', (provider.service_coverage ?? []).map(districtName).join(', ')],
  ].filter(([, value]) => value)

  return (
    <>
      <SampleNotice />
      {!sample && <CountView type="profile" id={provider.id} />}
      <div className="relative h-44 bg-primary-700 md:h-64">
        <CatalogPhoto src={provider.cover_image_url} alt="" slug={category?.slug} sizes="100vw" priority />
      </div>
      <div className="container pb-14">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-12">
          <header>
            <Avatar
              src={provider.business_logo_url}
              fallback={provider.business_name}
              size="2xl"
              shape="square"
              className="relative -mt-12 bg-white ring-4 ring-white"
            />
            <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-secondary-900 md:text-4xl">{provider.business_name}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-secondary-600">
              <Rating value={provider.rating} count={provider.review_count} className="text-base" />
              <span className="flex items-center gap-1">
                <MapPin className="h-4 w-4" aria-hidden="true" />
                {placeName(provider.city, provider.district) || 'Sri Lanka'}
              </span>
              {provider.verification_status === 'verified' && (
                <span className="flex items-center gap-1 font-medium text-primary-700">
                  <BadgeCheck className="h-5 w-5" aria-hidden="true" />
                  Verified by WorkFind
                </span>
              )}
            </div>
            {provider.short_intro && <p className="mt-4 max-w-prose text-lg text-secondary-800">{provider.short_intro}</p>}
          </header>

          <aside className="lg:row-span-2 lg:pt-8">
            <div className="lg:sticky lg:top-24">
              <ContactPanel provider={provider} />
              <div className="mt-2"><SaveButton providerId={provider.id} /></div>
              <h2 className="mt-8 font-semibold text-secondary-900">Opening hours</h2>
              <div className="mt-2"><OpeningHours availability={provider.availability} /></div>
              <div className="-ml-3 mt-4"><ReportButton type="user" id={provider.user_id} what="this provider" /></div>
            </div>
          </aside>

          <div>
            {services.listings.length > 0 && (
              <section>
                <h2 className="text-xl font-semibold text-secondary-900">Services</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {services.listings.map((listing) => <ListingCard key={listing.id} listing={listing} />)}
                </div>
              </section>
            )}
            <section className="mt-10">
              <h2 className="text-xl font-semibold text-secondary-900">About</h2>
              {provider.description && (
                <p className="mt-3 max-w-prose whitespace-pre-line leading-relaxed text-secondary-700">{provider.description}</p>
              )}
              <dl className="mt-6 border-t border-secondary-200">
                {facts.map(([label, value]) => (
                  <div key={label} className="grid gap-x-6 border-b border-secondary-200 py-3 sm:grid-cols-[9rem_1fr]">
                    <dt className="text-secondary-500">{label}</dt>
                    <dd className="font-medium text-secondary-900">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
            <section className="mt-10">
              <h2 className="text-xl font-semibold text-secondary-900">Reviews</h2>
              <ReviewList reviews={reviews} />
            </section>
          </div>
        </div>

        {similar.length > 0 && category && (
          <section className="mt-12 border-t border-secondary-200 pt-10">
            <h2 className="text-xl font-semibold text-secondary-900">Other {category.name.toLowerCase()} providers</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {similar.map((item) => <ProviderCard key={item.id} provider={item} category={category} />)}
            </div>
          </section>
        )}
      </div>
    </>
  )
}

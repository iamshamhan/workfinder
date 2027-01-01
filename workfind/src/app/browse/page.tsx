import type { Metadata } from 'next'
import Link from 'next/link'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { BrowseFilters } from '@/components/marketplace/BrowseFilters'
import { ListingCard } from '@/components/marketplace/ListingCard'
import { SampleNotice } from '@/components/marketplace/SampleNotice'
import { getCategories, getProvider, searchListings } from '@/lib/catalog'
import { DELIVERY_LABELS, districtName, PRICING_LABELS } from '@/lib/labels'

export const metadata: Metadata = {
  title: 'Browse services',
  description: 'Find service providers across Sri Lanka by trade, district, price and rating.',
}

const FILTER_KEYS = [
  'q', 'category', 'subcategory', 'provider', 'district', 'city', 'minPrice', 'maxPrice',
  'minRating', 'verified', 'pricingType', 'deliveryType', 'sort', 'page',
] as const

const amount = (value?: string) => {
  const number = value ? Number(value) : NaN
  return Number.isFinite(number) && number >= 0 ? number : undefined
}

export default async function BrowsePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const raw = await searchParams
  const params: Record<string, string> = {}
  for (const key of FILTER_KEYS) {
    const value = Array.isArray(raw[key]) ? raw[key][0] : raw[key]
    if (value) params[key] = value
  }

  const [categories, results, provider] = await Promise.all([
    getCategories(),
    searchListings({
      query: params.q,
      category: params.category,
      subcategory: params.subcategory,
      provider: params.provider,
      district: params.district,
      city: params.city,
      minPrice: amount(params.minPrice),
      maxPrice: amount(params.maxPrice),
      minRating: amount(params.minRating),
      verifiedOnly: params.verified === 'true',
      pricingType: params.pricingType,
      deliveryType: params.deliveryType,
      sort: params.sort,
      page: Math.floor(amount(params.page) ?? 1),
    }),
    params.provider ? getProvider(params.provider) : null,
  ])

  const hrefWith = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    return next.size ? `/browse?${next}` : '/browse'
  }

  const category = categories.find((c) => c.slug === params.category)
  const tags: { label: string; clear: Record<string, undefined> }[] = []
  const tag = (key: string, label: string | undefined, also: string[] = []) => {
    if (params[key]) tags.push({ label: label ?? params[key], clear: Object.fromEntries([key, ...also, 'page'].map((k) => [k, undefined])) })
  }
  tag('q', `“${params.q}”`)
  tag('category', category?.name, ['subcategory'])
  tag('subcategory', params.subcategory?.replace(/-/g, ' '))
  tag('provider', provider?.business_name)
  tag('district', districtName(params.district), ['city'])
  tag('city', params.city)
  tag('minPrice', `From LKR ${params.minPrice}`)
  tag('maxPrice', `Up to LKR ${params.maxPrice}`)
  tag('minRating', `Rated ${params.minRating} and up`)
  tag('verified', 'Verified')
  tag('pricingType', PRICING_LABELS[params.pricingType])
  tag('deliveryType', DELIVERY_LABELS[params.deliveryType])

  const title = [category?.name ?? 'All services', params.district && `in ${districtName(params.district)}`].filter(Boolean).join(' ')

  return (
    <>
      <SampleNotice />
      <div className="container py-8 md:py-12">
        <h1 className="font-sign text-5xl text-secondary-900 md:text-6xl">{title}</h1>
        <div className="mt-8 grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10">
          <aside aria-label="Filters">
            <BrowseFilters categories={categories.map((c) => ({ value: c.slug, label: c.name }))} current={params} />
          </aside>

          <section aria-label="Results">
            <div className="flex min-h-9 flex-wrap items-center gap-2">
              <p className="mr-2 text-secondary-600" role="status">
                {results.total === 1 ? '1 service' : `${results.total} services`}
              </p>
              {tags.map((item) => (
                <Link
                  key={item.label}
                  href={hrefWith(item.clear)}
                  aria-label={`Remove filter: ${item.label}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary-100 px-3 py-1.5 text-sm font-medium text-primary-900 hover:bg-primary-200"
                >
                  {item.label}
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ))}
              {tags.length > 1 && (
                <Link href="/browse" className="px-1 text-sm font-semibold text-primary-700 underline underline-offset-4">
                  Clear all
                </Link>
              )}
            </div>

            {results.listings.length > 0 ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {results.listings.map((listing) => (
                  <ListingCard key={listing.id} listing={listing} />
                ))}
              </div>
            ) : (
              <div className="mt-4 rounded-xl bg-secondary-100 px-6 py-12 sm:px-10">
                <h2 className="text-xl font-semibold text-secondary-900">{tags.length ? 'Nothing matches those filters yet' : 'No services here yet'}</h2>
                <p className="mt-2 max-w-prose text-secondary-600">
                  {tags.length > 0 && 'Remove a filter or try a nearby district. '}Post the job and let providers send you quotes.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  {tags.length > 0 && <Button href="/browse" variant="outline">Clear filters</Button>}
                  <Button href="/dashboard/customer/job-requests/new">Post a job</Button>
                </div>
              </div>
            )}

            {results.totalPages > 1 && (
              <nav aria-label="Pages" className="mt-8 flex items-center justify-between gap-4">
                {results.page > 1 ? (
                  <Button href={hrefWith({ page: String(results.page - 1) })} variant="outline">Previous</Button>
                ) : <span />}
                <p className="text-secondary-600">Page {results.page} of {results.totalPages}</p>
                {results.page < results.totalPages ? (
                  <Button href={hrefWith({ page: String(results.page + 1) })} variant="outline">Next</Button>
                ) : <span />}
              </nav>
            )}
          </section>
        </div>
      </div>
    </>
  )
}

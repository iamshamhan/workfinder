import Link from 'next/link'
import { Button } from '@/components/ui/Button'
import { CategoryIcon } from '@/components/marketplace/CategoryIcon'
import { signColour } from '@/components/marketplace/signs'
import { HeroSearch } from '@/components/marketplace/HeroSearch'
import { ListingCard } from '@/components/marketplace/ListingCard'
import { ProviderCard } from '@/components/marketplace/ProviderCard'
import { SampleNotice } from '@/components/marketplace/SampleNotice'
import { SRI_LANKAN_DISTRICTS, SRI_LANKAN_PROVINCES } from '@/constants/sri-lanka'
import { getCategories, getTopProviders, searchListings } from '@/lib/catalog'
import { cn } from '@/lib/utils'

const popularSearches = ['Electrician', 'Plumber', 'House cleaning', 'AC repair', 'Tutor']

const steps = [
  { title: 'Search, or post the job', text: 'Look through services near you, or describe the work once and let providers come to you.' },
  { title: 'Compare prices and reviews', text: 'See prices in rupees, past reviews and the districts each provider covers.' },
  { title: 'Agree the details directly', text: 'Call, WhatsApp or message the provider. You deal with them, not with us.' },
]

export default async function HomePage() {
  const [categories, providers, popular] = await Promise.all([
    getCategories(),
    getTopProviders({ limit: 4 }),
    searchListings({ limit: 4 }),
  ])

  return (
    <>
      <SampleNotice />
      <section className="bg-accent-400">
        <div className="container grid items-center gap-10 py-12 md:py-16 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-14">
          <div>
            <h1 className="font-sign text-[clamp(3rem,7.5vw,5.75rem)] leading-[0.92] text-secondary-900">
              Good hands for every job
            </h1>
            <p className="mt-5 max-w-xl text-lg text-secondary-800">
              Find electricians, plumbers, tutors, drivers and more across all 25 districts of Sri Lanka.
            </p>
            <div className="mt-7">
              <HeroSearch />
            </div>
            <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-secondary-900">
              <span>Often searched:</span>
              {popularSearches.map((term) => (
                <Link key={term} href={`/browse?q=${encodeURIComponent(term)}`} className="font-semibold underline decoration-secondary-900/40 underline-offset-4 hover:decoration-secondary-900">
                  {term}
                </Link>
              ))}
            </p>
          </div>
          <nav aria-label="Popular trades" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
            {categories.slice(0, 6).map((category) => (
              <Link
                key={category.id}
                href={`/categories/${category.slug}`}
                className={cn(
                  'flex min-h-24 flex-col justify-between rounded-lg p-4 ring-2 ring-secondary-900 transition-transform hover:-translate-y-0.5 lg:min-h-32',
                  signColour(category.slug),
                  category.slug === 'electrical' && 'bg-white'
                )}
              >
                <CategoryIcon slug={category.slug} className="h-7 w-7" />
                <span className="font-sign text-2xl lg:text-3xl">{category.name}</span>
              </Link>
            ))}
          </nav>
        </div>
      </section>

      <section className="container py-14 md:py-20">
        <h2 className="font-sign text-4xl text-secondary-900 md:text-5xl">All trades</h2>
        <ul className="mt-6 grid grid-cols-2 gap-x-6 sm:grid-cols-3 lg:grid-cols-5">
          {categories.map((category) => (
            <li key={category.id} className="border-b border-secondary-200">
              <Link href={`/categories/${category.slug}`} className="flex items-center gap-3 py-3.5 font-medium text-secondary-800 hover:text-primary-700">
                <CategoryIcon slug={category.slug} className="h-5 w-5 text-primary-600" />
                {category.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {popular.listings.length > 0 && (
        <section className="border-y border-secondary-200 bg-secondary-50">
          <div className="container py-14 md:py-20">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="font-sign text-4xl text-secondary-900 md:text-5xl">Most viewed services</h2>
              <Link href="/browse" className="font-semibold text-primary-700 underline underline-offset-4 hover:text-primary-800">
                See all services
              </Link>
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {popular.listings.map((listing) => (
                <ListingCard key={listing.id} listing={listing} />
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="container grid gap-10 py-14 md:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <div>
          <h2 className="font-sign text-4xl text-secondary-900 md:text-5xl">How hiring works</h2>
          <p className="mt-4 max-w-sm text-secondary-600">Posting a job is free, and you choose who to hire.</p>
          <Button href="/dashboard/customer/job-requests/new" size="lg" className="mt-6">
            Post a job
          </Button>
        </div>
        <ol>
          {steps.map((step, index) => (
            <li key={step.title} className="grid grid-cols-[3rem_1fr] border-t border-secondary-200 py-6 last:pb-0">
              <span className="font-sign text-4xl text-primary-600" aria-hidden="true">{index + 1}</span>
              <div>
                <h3 className="text-lg font-semibold text-secondary-900">{step.title}</h3>
                <p className="mt-1 max-w-prose text-secondary-600">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {providers.length > 0 && (
        <section className="border-t border-secondary-200">
          <div className="container py-14 md:py-20">
            <h2 className="font-sign text-4xl text-secondary-900 md:text-5xl">Highest rated providers</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {providers.map((provider) => (
                <ProviderCard key={provider.id} provider={provider} category={categories.find((c) => c.id === provider.main_category_id)} />
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="border-t border-secondary-200 bg-secondary-50">
        <div className="container py-14 md:py-20">
          <h2 className="font-sign text-4xl text-secondary-900 md:text-5xl">Find someone near you</h2>
          <dl className="mt-6 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
            {SRI_LANKAN_PROVINCES.map((province) => (
              <div key={province} className="border-t border-secondary-200 py-4">
                <dt className="text-sm text-secondary-500">{province} Province</dt>
                <dd className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                  {SRI_LANKAN_DISTRICTS.filter((district) => district.province === province).map((district) => (
                    <Link key={district.id} href={`/browse?district=${district.id}`} className="font-semibold text-secondary-800 hover:text-primary-700 hover:underline">
                      {district.name}
                    </Link>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="bg-primary-700 text-white">
        <div className="container flex flex-col gap-8 py-14 md:flex-row md:items-center md:justify-between md:py-20">
          <div>
            <h2 className="font-sign text-4xl md:text-6xl">Put up your own sign</h2>
            <p className="mt-4 max-w-xl text-lg text-primary-100">
              List your services, choose the districts you cover and quote on jobs people have posted.
            </p>
          </div>
          <Button href="/auth/register?role=provider" size="lg" className="bg-accent-400 text-secondary-900 hover:bg-accent-300 active:bg-accent-500">
            Offer your services
          </Button>
        </div>
      </section>
    </>
  )
}

import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { CategoryIcon } from '@/components/marketplace/CategoryIcon'
import { ListingCard } from '@/components/marketplace/ListingCard'
import { ProviderCard } from '@/components/marketplace/ProviderCard'
import { SampleNotice } from '@/components/marketplace/SampleNotice'
import { signColour } from '@/components/marketplace/signs'
import { getCategory, getTopProviders, searchListings } from '@/lib/catalog'
import { cn } from '@/lib/utils'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = await getCategory((await params).slug)
  if (!category) return { title: 'Category not found' }
  return { title: `${category.name} services`, description: category.description ?? undefined }
}

export default async function CategoryPage({ params }: Props) {
  const category = await getCategory((await params).slug)
  if (!category) notFound()

  const [results, providers] = await Promise.all([
    searchListings({ category: category.slug, limit: 9 }),
    getTopProviders({ categoryId: category.id, limit: 4 }),
  ])

  return (
    <>
      <SampleNotice />
      <section className={cn(signColour(category.slug))}>
        <div className="container flex items-end justify-between gap-6 py-10 md:py-14">
          <div>
            <nav aria-label="Breadcrumb">
              <Link href="/categories" className="font-medium underline underline-offset-4">All categories</Link>
            </nav>
            <h1 className="mt-4 font-sign text-6xl md:text-8xl">{category.name}</h1>
            {category.description && <p className="mt-4 max-w-xl text-lg">{category.description}</p>}
          </div>
          <CategoryIcon slug={category.slug} className="hidden h-28 w-28 shrink-0 sm:block" />
        </div>
      </section>

      <div className="container py-10 md:py-14">
        {category.subcategories.length > 0 && (
          <nav aria-label={`Types of ${category.name.toLowerCase()} work`} className="mb-10 flex flex-wrap gap-2">
            {category.subcategories.map((subcategory) => (
              <Link
                key={subcategory.id}
                href={`/browse?category=${category.slug}&subcategory=${subcategory.slug}`}
                className="rounded-full border border-secondary-300 px-4 py-2 font-medium text-secondary-800 hover:border-primary-600 hover:text-primary-700"
              >
                {subcategory.name}
              </Link>
            ))}
          </nav>
        )}

        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="text-2xl font-semibold text-secondary-900">Services</h2>
          {results.total > 0 && (
            <Link href={`/browse?category=${category.slug}`} className="font-semibold text-primary-700 underline underline-offset-4">
              Filter by district or price
            </Link>
          )}
        </div>
        {results.listings.length > 0 ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {results.listings.map((listing) => <ListingCard key={listing.id} listing={listing} />)}
          </div>
        ) : (
          <div className="mt-5 rounded-xl bg-secondary-100 px-6 py-12 sm:px-10">
            <p className="text-lg font-semibold text-secondary-900">Nobody has listed {category.name.toLowerCase()} work here yet</p>
            <p className="mt-2 max-w-prose text-secondary-600">Post the job and we&apos;ll show it to providers who join this category.</p>
            <Button href="/dashboard/customer/job-requests/new" className="mt-6">Post a job</Button>
          </div>
        )}

        {providers.length > 0 && (
          <>
            <h2 className="mt-14 text-2xl font-semibold text-secondary-900">Providers</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {providers.map((provider) => <ProviderCard key={provider.id} provider={provider} category={category} />)}
            </div>
          </>
        )}
      </div>
    </>
  )
}

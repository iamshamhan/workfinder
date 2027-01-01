import type { Metadata } from 'next'
import Link from 'next/link'
import { Button } from '@/components/ui/Button'
import { CategoryIcon } from '@/components/marketplace/CategoryIcon'
import { SampleNotice } from '@/components/marketplace/SampleNotice'
import { signColour } from '@/components/marketplace/signs'
import { getCategories, getListingCounts } from '@/lib/catalog'
import { cn } from '@/lib/utils'

export const metadata: Metadata = {
  title: 'Service categories',
  description: 'Every trade on WorkFind, from electricians and plumbers to tutors and photographers.',
}

export default async function CategoriesPage() {
  const [categories, counts] = await Promise.all([getCategories(), getListingCounts()])

  return (
    <>
      <SampleNotice />
      <div className="container py-8 md:py-12">
        <h1 className="font-sign text-5xl text-secondary-900 md:text-6xl">What needs doing?</h1>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => {
            const count = counts[category.id] ?? 0
            return (
              <Link
                key={category.id}
                href={`/categories/${category.slug}`}
                className={cn('flex min-h-44 flex-col rounded-xl p-5 transition-transform hover:-translate-y-0.5', signColour(category.slug))}
              >
                <div className="flex items-start justify-between gap-4">
                  <h2 className="font-sign text-4xl">{category.name}</h2>
                  <CategoryIcon slug={category.slug} className="h-8 w-8 shrink-0" />
                </div>
                {category.description && <p className="mt-3 max-w-[34ch]">{category.description}</p>}
                <p className="mt-auto pt-4 font-semibold">
                  {count === 0 ? 'No services listed yet' : count === 1 ? '1 service' : `${count} services`}
                </p>
              </Link>
            )
          })}
        </div>
        <div className="mt-12 flex flex-wrap items-center justify-between gap-6 border-t border-secondary-200 pt-8">
          <div>
            <h2 className="text-xl font-semibold text-secondary-900">Not sure which trade you need?</h2>
            <p className="mt-1 text-secondary-600">Describe the job and providers who can do it will send you quotes.</p>
          </div>
          <Button href="/dashboard/customer/job-requests/new" size="lg">Post a job</Button>
        </div>
      </div>
    </>
  )
}

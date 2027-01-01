import Link from 'next/link'
import { FilterTabs } from '@/components/dashboard/kit'
import { Button } from '@/components/ui/Button'
import { PAGE_SIZE, type readFilters } from '@/lib/dashboard/admin'

type Filters = Awaited<ReturnType<typeof readFilters>>

export function ListTools({ base, tabs, filters, search }: { base: string; tabs: [string, string][]; filters: Filters; search?: string }) {
  if (filters.id) {
    return <p className="mb-5 text-secondary-700">Showing one result. <Link href={base} className="font-semibold text-primary-700 underline underline-offset-4">Show the whole list</Link></p>
  }
  return (
    <>
      {search && (
        <form action={base} role="search" className="mb-5 flex max-w-lg gap-2">
          {filters.status && <input type="hidden" name="status" value={filters.status} />}
          <input
            type="search" name="q" defaultValue={filters.q} aria-label={search} placeholder={search}
            className="min-h-11 min-w-0 flex-1 rounded-lg border border-secondary-300 bg-white px-3.5 text-base text-secondary-900 placeholder:text-secondary-500 focus-visible:border-primary-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
          />
          <Button type="submit" variant="outline">Search</Button>
        </form>
      )}
      <FilterTabs base={base} current={filters.status} options={tabs} />
    </>
  )
}

export function Pager({ base, filters, loaded }: { base: string; filters: Filters; loaded: number }) {
  const href = (page: number) => {
    const params = new URLSearchParams()
    if (filters.status) params.set('status', filters.status)
    if (filters.q) params.set('q', filters.q)
    if (page > 1) params.set('page', String(page))
    return `${base}?${params}`
  }
  const more = loaded > PAGE_SIZE
  if (filters.page === 1 && !more) return null
  return (
    <nav aria-label="Pages" className="mt-6 flex items-center gap-3">
      {filters.page > 1 && <Button href={href(filters.page - 1)} variant="outline" size="sm">Newer</Button>}
      <span className="text-secondary-600">Page {filters.page}</span>
      {more && <Button href={href(filters.page + 1)} variant="outline" size="sm">Older</Button>}
    </nav>
  )
}

import { first } from '@/lib/utils'

export const PAGE_SIZE = 30

type Params = Promise<Record<string, string | string[] | undefined>>

/** Reads the filters every admin list shares from the address. */
export async function readFilters(searchParams: Params, tabs: [string, string][]) {
  const params = await searchParams
  const wanted = first(params.status) ?? ''
  const id = first(params.id) ?? ''
  const page = Math.max(1, Math.floor(Number(first(params.page))) || 1)
  return {
    status: tabs.some(([value]) => value === wanted) ? wanted : '',
    q: (first(params.q) ?? '').trim().slice(0, 100),
    id: /^[0-9a-f-]{36}$/i.test(id) ? id : '',
    page,
    // One extra row tells us whether there is another page.
    range: [(page - 1) * PAGE_SIZE, page * PAGE_SIZE] as const,
  }
}

/** A search term for ILIKE, with its wildcards taken literally. */
export const like = (text: string) => `%${text.replace(/[\\%_]/g, '\\$&')}%`

/** Where an admin looks at the thing a report or a history entry is about. */
export function targetHref(type: string, id: string) {
  const page = { listing: 'listings', provider: 'providers', review: 'reviews', user: 'users', report: 'reports', category: 'categories' }[type]
  return page && `/dashboard/admin/${page}${page === 'categories' ? '' : `?id=${id}`}`
}

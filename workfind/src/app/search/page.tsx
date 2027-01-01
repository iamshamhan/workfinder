import { redirect } from 'next/navigation'

/** Browse is the one search page. Old /search links keep their filters. */
export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(await searchParams)) {
    const first = Array.isArray(value) ? value[0] : value
    if (first) params.set(key, first)
  }
  redirect(params.size ? `/browse?${params}` : '/browse')
}

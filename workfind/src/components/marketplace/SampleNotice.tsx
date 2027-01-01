import { isSampleCatalogue } from '@/lib/catalog'

/** Development only: says plainly that the listings on the page are not real. */
export async function SampleNotice() {
  if (!(await isSampleCatalogue())) return null
  return (
    <p className="border-b border-secondary-200 bg-secondary-100 px-4 py-2 text-center text-sm text-secondary-700">
      Sample listings are showing because the database isn&apos;t connected yet.
    </p>
  )
}

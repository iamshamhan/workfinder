'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select, type SelectOption } from '@/components/ui/Select'
import { SRI_LANKAN_DISTRICTS } from '@/constants/sri-lanka'
import { DELIVERY_LABELS, PRICING_LABELS } from '@/lib/labels'
import { cn } from '@/lib/utils'

const toOptions = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }))

const sortOptions = [
  { value: '', label: 'Most viewed' },
  { value: 'rating', label: 'Highest rated' },
  { value: 'reviews', label: 'Most reviewed' },
  { value: 'newest', label: 'Newest' },
  { value: 'price_low', label: 'Price, low to high' },
  { value: 'price_high', label: 'Price, high to low' },
]

/** Lists apply as soon as they change; typed fields apply on Enter or "Show results". */
export function BrowseFilters({ categories, current }: { categories: SelectOption[]; current: Record<string, string> }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [open, setOpen] = useState(false)

  function apply(form: HTMLFormElement, changes: Record<string, string> = {}) {
    const params = new URLSearchParams()
    for (const [key, value] of new FormData(form)) if (value) params.set(key, String(value).trim())
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value)
      else params.delete(key)
    }
    // A subcategory or provider from the link survives until the category changes.
    for (const key of ['subcategory', 'provider']) {
      if (current[key] && (params.get('category') ?? '') === (current.category ?? '')) params.set(key, current[key])
    }
    startTransition(() => router.push(params.size ? `/browse?${params}` : '/browse', { scroll: false }))
  }

  const select = (name: string, label: string, options: SelectOption[]) => (
    <Select
      id={`filter-${name}`}
      name={name}
      label={label}
      options={options}
      defaultValue={current[name] ?? ''}
      onChange={(value) => {
        const form = document.getElementById('browse-filters') as HTMLFormElement
        apply(form, { [name]: value })
      }}
    />
  )

  return (
    <form
      id="browse-filters"
      // Remounting puts the fields back in step after Back, Forward or Clear.
      key={JSON.stringify(current)}
      onSubmit={(event) => {
        event.preventDefault()
        setOpen(false)
        apply(event.currentTarget)
      }}
      aria-busy={pending}
      className={cn('transition-opacity', pending && 'opacity-60')}
    >
      <Input id="filter-q" name="q" type="search" label="Search" placeholder="Wiring, tiling, piano" defaultValue={current.q ?? ''} />
      <Button
        variant="outline"
        className="mt-3 w-full lg:hidden"
        aria-expanded={open}
        aria-controls="more-filters"
        type="button"
        leftIcon={<SlidersHorizontal className="h-4 w-4" />}
        onClick={() => setOpen(!open)}
      >
        {open ? 'Hide filters' : 'Filters and sorting'}
      </Button>
      <div id="more-filters" className={cn('mt-5 space-y-5 lg:block', !open && 'hidden')}>
        {select('sort', 'Sort by', sortOptions)}
        {select('category', 'Category', [{ value: '', label: 'All categories' }, ...categories])}
        {select('district', 'District', [{ value: '', label: 'All districts' }, ...SRI_LANKAN_DISTRICTS.map((d) => ({ value: d.id, label: d.name }))])}
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-secondary-700">Price in rupees</legend>
          <div className="grid grid-cols-2 gap-2">
            <Input id="filter-min" name="minPrice" type="number" min={0} inputMode="numeric" placeholder="From" aria-label="Lowest price" defaultValue={current.minPrice ?? ''} />
            <Input id="filter-max" name="maxPrice" type="number" min={0} inputMode="numeric" placeholder="To" aria-label="Highest price" defaultValue={current.maxPrice ?? ''} />
          </div>
        </fieldset>
        {select('pricingType', 'How they charge', [{ value: '', label: 'Any' }, ...toOptions(PRICING_LABELS)])}
        {select('deliveryType', 'Where the work happens', [{ value: '', label: 'Anywhere' }, ...toOptions(DELIVERY_LABELS)])}
        {select('minRating', 'Rating', [
          { value: '', label: 'Any rating' },
          { value: '4.5', label: '4.5 and up' },
          { value: '4', label: '4 and up' },
          { value: '3', label: '3 and up' },
        ])}
        <label className="flex min-h-11 items-center gap-3 text-secondary-800">
          <input
            type="checkbox"
            name="verified"
            value="true"
            defaultChecked={current.verified === 'true'}
            onChange={(event) => apply(event.currentTarget.form!)}
            className="h-5 w-5"
          />
          Verified providers only
        </label>
        <Button type="submit" fullWidth>
          Show results
        </Button>
      </div>
    </form>
  )
}

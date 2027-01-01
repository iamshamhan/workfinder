import { MapPin, Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { SRI_LANKAN_DISTRICTS } from '@/constants/sri-lanka'

/** A plain GET form, so searching works before JavaScript has loaded. */
export function HeroSearch() {
  return (
    <form
      action="/browse"
      role="search"
      className="grid gap-2 rounded-xl bg-white p-2 ring-2 ring-secondary-900 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto]"
    >
      <label className="relative block">
        <span className="visually-hidden">What do you need done?</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-secondary-500" aria-hidden="true" />
        <input
          name="q"
          type="search"
          placeholder="Electrician, AC repair, tutor"
          className="h-12 w-full rounded-lg bg-transparent pl-10 pr-3 text-base text-secondary-900 placeholder:text-secondary-500"
        />
      </label>
      <label className="relative block border-t border-secondary-200 sm:border-l sm:border-t-0">
        <span className="visually-hidden">District</span>
        <MapPin className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-secondary-500" aria-hidden="true" />
        <select name="district" defaultValue="" className="h-12 w-full rounded-lg bg-transparent pl-10 pr-3 text-base text-secondary-900">
          <option value="">All districts</option>
          {SRI_LANKAN_DISTRICTS.map((district) => (
            <option key={district.id} value={district.id}>
              {district.name}
            </option>
          ))}
        </select>
      </label>
      <Button type="submit" size="lg">
        Search
      </Button>
    </form>
  )
}

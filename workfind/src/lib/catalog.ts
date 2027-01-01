import 'server-only'
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import {
  mockCategories,
  mockListings,
  mockProviders,
  mockReviews,
  mockSubcategories,
  searchListings as searchSampleListings,
} from '@/lib/mock-data'
import type { Category, ProviderProfile, Review, ServiceListing, Subcategory } from '@/types'

/**
 * Public catalogue reads: categories, listings and provider profiles.
 *
 * In development, when Supabase is not set up or cannot be reached, these
 * return the sample catalogue so the pages can still be worked on. Production
 * never shows sample data.
 */

export type CatalogProvider = ProviderProfile
export type CatalogListing = ServiceListing & {
  provider: CatalogProvider | null
  category: Pick<Category, 'id' | 'name' | 'slug'> | null
  subcategory: Pick<Subcategory, 'id' | 'name' | 'slug'> | null
  /** Only loaded for a single service's own page. */
  images?: { image_url: string; display_order: number }[]
}

export interface ListingFilters {
  query?: string
  category?: string
  subcategory?: string
  provider?: string
  district?: string
  city?: string
  minPrice?: number
  maxPrice?: number
  minRating?: number
  verifiedOnly?: boolean
  pricingType?: string
  deliveryType?: string
  sort?: string
  page?: number
  limit?: number
}

export interface ListingResults {
  listings: CatalogListing[]
  total: number
  page: number
  totalPages: number
}

type QueryError = { code?: string; message: string } | null

const sampleAllowed = process.env.NODE_ENV !== 'production'

/** Supabase reports network failures without a Postgres or PostgREST code. */
function isUnreachable(error: QueryError) {
  return !!error && !error.code
}

/** When Supabase last failed to answer, so each page doesn't wait to find out again. */
let unreachableSince = 0
const RECHECK_AFTER = 60_000

/** True when the pages are showing the sample catalogue. */
export const isSampleCatalogue = cache(async () => {
  if (!sampleAllowed) return false
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL?.startsWith('http')) return true
  if (Date.now() - unreachableSince < RECHECK_AFTER) return true
  const supabase = await createClient()
  const { error } = await supabase.from('categories').select('id').limit(1).retry(false)
  const unreachable = isUnreachable(error)
  unreachableSince = unreachable ? Date.now() : 0
  return unreachable
})

function check(error: QueryError, what: string) {
  if (error) throw new Error(`Could not load ${what}: ${error.message}`)
}

const LISTING_SELECT = `
  *,
  provider:provider_profiles!inner (*),
  category:categories (id, name, slug),
  subcategory:subcategories (id, name, slug)
`

function toSampleListing(listing: ServiceListing): CatalogListing {
  return {
    ...listing,
    provider: mockProviders.find((p) => p.id === listing.provider_id) ?? null,
    category: mockCategories.find((c) => c.id === listing.category_id) ?? null,
    subcategory: mockSubcategories.find((s) => s.id === listing.subcategory_id) ?? null,
  }
}

/** What people type, mapped to the category that answers it. */
const TRADE_WORDS: Record<string, string> = {
  electrician: 'electrical', wiring: 'electrical', plumber: 'plumbing', cleaner: 'cleaning', cleaning: 'cleaning',
  mason: 'construction', builder: 'construction', contractor: 'construction', carpenter: 'repairs', repair: 'repairs',
  mover: 'transport', driver: 'transport', lorry: 'transport', tutor: 'education', tuition: 'education',
  teacher: 'education', developer: 'technology', computer: 'technology', website: 'technology', salon: 'beauty',
  hairdresser: 'beauty', makeup: 'beauty', caterer: 'events', decorator: 'events', painter: 'painting',
  gardener: 'gardening', landscaper: 'gardening', ac: 'hvac', 'air conditioning': 'hvac', mechanic: 'automotive',
  photographer: 'photography',
}

function categorySlugsFor(query: string) {
  const words = query.toLowerCase().split(/\s+/)
  const slugs = Object.entries(TRADE_WORDS)
    .filter(([word]) => words.includes(word) || words.includes(`${word}s`) || (word.includes(' ') && query.toLowerCase().includes(word)))
    .map(([, slug]) => slug)
  // "AC repair" means air conditioning, not general repairs.
  return slugs.length > 1 ? slugs.filter((slug) => slug !== 'repairs') : slugs
}

export const getCategories = cache(async (): Promise<Category[]> => {
  if (await isSampleCatalogue()) return mockCategories.filter((c) => c.is_active)
  const supabase = await createClient()
  const { data, error } = await supabase.from('categories').select('*').eq('is_active', true).order('display_order')
  check(error, 'categories')
  return data ?? []
})

export const getCategory = cache(async (slug: string) => {
  const category = (await getCategories()).find((c) => c.slug === slug)
  if (!category) return null
  let subcategories: Subcategory[]
  if (await isSampleCatalogue()) {
    subcategories = mockSubcategories.filter((s) => s.category_id === category.id && s.is_active)
  } else {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('subcategories').select('*').eq('category_id', category.id).eq('is_active', true).order('display_order')
    check(error, 'subcategories')
    subcategories = data ?? []
  }
  return { ...category, subcategories }
})

/** Published listings per category id. */
export const getListingCounts = cache(async (): Promise<Record<string, number>> => {
  let rows: { category_id: string }[]
  if (await isSampleCatalogue()) {
    rows = mockListings.filter((l) => l.status === 'published')
  } else {
    const supabase = await createClient()
    const { data, error } = await supabase.from('service_listings').select('category_id').eq('status', 'published')
    check(error, 'listing counts')
    rows = data ?? []
  }
  const counts: Record<string, number> = {}
  for (const row of rows) counts[row.category_id] = (counts[row.category_id] ?? 0) + 1
  return counts
})

export async function searchListings(filters: ListingFilters): Promise<ListingResults> {
  const limit = Math.min(Math.max(filters.limit || 12, 1), 50)
  const page = Math.max(filters.page || 1, 1)
  const query = filters.query?.trim()
  const tradeSlugs = query ? categorySlugsFor(query) : []

  if (await isSampleCatalogue()) {
    const { listings } = searchSampleListings({
      category: filters.category,
      district: filters.district,
      city: filters.city,
      minPrice: filters.minPrice,
      maxPrice: filters.maxPrice,
      minRating: filters.minRating,
      verifiedOnly: filters.verifiedOnly,
      pricingType: filters.pricingType ? [filters.pricingType] : undefined,
      serviceDeliveryType: filters.deliveryType ? [filters.deliveryType] : undefined,
      sortBy: filters.sort as 'relevant',
      limit: 1000,
    })
    const needle = query?.toLowerCase()
    const matches = listings.map(toSampleListing).filter((l) =>
      (!filters.provider || l.provider_id === filters.provider) &&
      (!filters.subcategory || l.subcategory?.slug === filters.subcategory) &&
      (!needle ||
        [l.title, l.description, ...l.tags].some((text) => text.toLowerCase().includes(needle)) ||
        (!!l.category && tradeSlugs.includes(l.category.slug)))
    )
    return {
      listings: matches.slice((page - 1) * limit, page * limit),
      total: matches.length,
      page,
      totalPages: Math.ceil(matches.length / limit),
    }
  }

  const supabase = await createClient()
  const categories = await getCategories()
  let request = supabase.from('service_listings').select(LISTING_SELECT, { count: 'exact' }).eq('status', 'published')

  if (filters.category) {
    const category = categories.find((c) => c.slug === filters.category)
    if (!category) return { listings: [], total: 0, page, totalPages: 0 }
    request = request.eq('category_id', category.id)
    if (filters.subcategory) {
      const details = await getCategory(category.slug)
      const subcategory = details?.subcategories.find((s) => s.slug === filters.subcategory)
      if (subcategory) request = request.eq('subcategory_id', subcategory.id)
    }
  }
  if (filters.provider) request = request.eq('provider_id', filters.provider)
  if (filters.district) request = request.eq('district', filters.district)
  if (filters.city) request = request.eq('city', filters.city)
  if (filters.minPrice !== undefined) request = request.gte('price_amount', filters.minPrice)
  if (filters.maxPrice !== undefined) request = request.lte('price_amount', filters.maxPrice)
  if (filters.pricingType) request = request.eq('pricing_type', filters.pricingType)
  if (filters.deliveryType) request = request.eq('location_type', filters.deliveryType)
  if (filters.minRating !== undefined) request = request.gte('provider.rating', filters.minRating)
  if (filters.verifiedOnly) request = request.eq('provider.verification_status', 'verified')
  if (query) {
    // Characters with a meaning in PostgREST filters or LIKE patterns become spaces.
    const safe = query.replace(/[,()"\\%*_:.]/g, ' ').trim()
    const ids = categories.filter((c) => tradeSlugs.includes(c.slug)).map((c) => c.id)
    const parts = safe ? [`title.ilike."%${safe}%"`, `description.ilike."%${safe}%"`] : []
    if (ids.length) parts.push(`category_id.in.(${ids.join(',')})`)
    if (parts.length) request = request.or(parts.join(','))
  }

  switch (filters.sort) {
    case 'rating': request = request.order('provider(rating)', { ascending: false }); break
    case 'reviews': request = request.order('provider(review_count)', { ascending: false }); break
    case 'newest': request = request.order('published_at', { ascending: false, nullsFirst: false }); break
    case 'price_low': request = request.order('price_amount', { ascending: true, nullsFirst: false }); break
    case 'price_high': request = request.order('price_amount', { ascending: false, nullsFirst: false }); break
    default: request = request.order('view_count', { ascending: false })
  }

  const { data, error, count } = await request.order('id').range((page - 1) * limit, page * limit - 1)
  check(error, 'services')
  return {
    listings: (data ?? []) as unknown as CatalogListing[],
    total: count ?? 0,
    page,
    totalPages: Math.ceil((count ?? 0) / limit),
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const getListing = cache(async (id: string): Promise<CatalogListing | null> => {
  if (await isSampleCatalogue()) {
    const listing = mockListings.find((l) => l.id === id && l.status === 'published')
    return listing ? toSampleListing(listing) : null
  }
  if (!UUID.test(id)) return null
  const supabase = await createClient()
  const { data, error } = await supabase.from('service_listings').select(`${LISTING_SELECT}, images:listing_images (image_url, display_order)`).eq('id', id).maybeSingle()
  check(error, 'this service')
  return data as unknown as CatalogListing | null
})

export const getProvider = cache(async (id: string): Promise<(CatalogProvider & { category: Category | null }) | null> => {
  let provider: CatalogProvider | null
  if (await isSampleCatalogue()) {
    provider = mockProviders.find((p) => p.id === id) ?? null
  } else {
    if (!UUID.test(id)) return null
    const supabase = await createClient()
    const { data, error } = await supabase.from('provider_profiles').select('*').eq('id', id).maybeSingle()
    check(error, 'this provider')
    provider = data
  }
  if (!provider) return null
  const categories = await getCategories()
  return { ...provider, category: categories.find((c) => c.id === provider.main_category_id) ?? null }
})

export async function getTopProviders({ categoryId, exclude, limit = 4 }: { categoryId?: string; exclude?: string; limit?: number } = {}) {
  if (await isSampleCatalogue()) {
    return mockProviders
      .filter((p) => p.verification_status === 'verified' && p.id !== exclude && (!categoryId || p.main_category_id === categoryId))
      .sort((a, b) => b.rating - a.rating || b.review_count - a.review_count)
      .slice(0, limit)
  }
  const supabase = await createClient()
  let request = supabase.from('provider_profiles').select('*').eq('verification_status', 'verified')
  if (categoryId) request = request.eq('main_category_id', categoryId)
  if (exclude) request = request.neq('id', exclude)
  const { data, error } = await request.order('rating', { ascending: false }).order('review_count', { ascending: false }).limit(limit)
  check(error, 'providers')
  return (data ?? []) as CatalogProvider[]
}

export async function getProviderReviews(providerId: string, limit = 20): Promise<Review[]> {
  if (await isSampleCatalogue()) {
    return mockReviews.filter((r) => r.provider_id === providerId && r.status === 'published').slice(0, limit)
  }
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('reviews').select('*').eq('provider_id', providerId).eq('status', 'published')
    .order('created_at', { ascending: false }).limit(limit)
  check(error, 'reviews')
  return data ?? []
}

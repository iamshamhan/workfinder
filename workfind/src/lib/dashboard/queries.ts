import type { SupabaseClient } from '@supabase/supabase-js'
import type { CategoryOption } from '@/components/dashboard/fields'
import type { JobRequest, ProviderProfile, Quotation } from '@/types'

/** A provider can be missing when their account was suspended. */
export type CustomerQuote = Quotation & { provider: ProviderProfile | null; job: Pick<JobRequest, 'id' | 'title' | 'status'> }

export const QUOTE_SELECT = '*, provider:provider_profiles (*), job:job_requests (id, title, status)'

/** The time limit has passed, although the customer never answered. */
export const isExpired = (quote: Pick<Quotation, 'status' | 'valid_until'>) =>
  quote.status === 'pending' && !!quote.valid_until && new Date(quote.valid_until) < new Date()

export async function getCategoryOptions(supabase: SupabaseClient): Promise<CategoryOption[]> {
  const { data, error } = await supabase
    .from('categories').select('id, name, subcategories (id, name)').eq('is_active', true).order('display_order')
    .order('display_order', { referencedTable: 'subcategories' })
  if (error) throw error
  return data
}

export type JobWithCategory = JobRequest & {
  category: { id: string; name: string; slug: string } | null
  subcategory: { name: string } | null
}

export const JOB_SELECT = '*, category:categories (id, name, slug), subcategory:subcategories (name)'

export type ProviderQuote = Quotation & {
  job: (JobWithCategory & { customer: { user_id: string; full_name: string | null } | null }) | null
}

const CUSTOMER = 'customer:profiles!job_requests_customer_id_fkey (user_id, full_name)'
export const PROVIDER_JOB_SELECT = `${JOB_SELECT}, ${CUSTOMER}`
export const PROVIDER_QUOTE_SELECT = `*, job:job_requests (${PROVIDER_JOB_SELECT})`

/** What a business page needs before customers can trust it, and before it can be verified. */
export function missingDetails(provider: ProviderProfile) {
  return [
    !provider.main_category_id && 'your trade',
    !provider.short_intro && 'a short introduction',
    !provider.description && 'a description of your work',
    !provider.district && 'where you are based',
    !provider.phone && 'a phone number',
  ].filter((item): item is string => !!item)
}

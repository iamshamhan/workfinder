'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { openConversation } from '@/app/dashboard/actions'
import { failed, parseForm, type ActionResult } from '@/lib/action-state'
import { requireProvider } from '@/lib/auth/session'
import { missingDetails } from '@/lib/dashboard/queries'
import { today } from '@/lib/labels'
import { getSupabaseUrl } from '@/lib/supabase/client'
import { generateSlug, isValidSriLankanPhone } from '@/lib/utils'

const HOME = '/dashboard/provider'
const refresh = () => revalidatePath(HOME, 'layout')

/** Public pictures are stored as full links, so only accept ones from the owner's own folder. */
const isOwnUpload = (url: string, bucket: string, owner: string) =>
  url.startsWith(`${getSupabaseUrl()}/storage/v1/object/public/${bucket}/${owner}/`)

// Quotations

const quoteSchema = z.object({
  job_request_id: z.uuid(),
  amount: z.coerce.number('Write your price as a number.').positive('The price must be more than 0.').max(1e9, 'That price is too large.'),
  description: z.string('Say what the price covers.').trim().min(10, 'Say a little more about what the price covers.').max(3000),
  estimated_duration: z.string().trim().max(100).optional(),
  valid_until: z.iso.date().refine((date) => date >= today(), 'Choose an end date that has not passed.').optional(),
})

export async function saveQuote(form: FormData): Promise<ActionResult> {
  const { supabase, provider } = await requireProvider()
  const { data, error } = parseForm(quoteSchema, form)
  if (error !== undefined) return { error }
  const { job_request_id, ...rest } = data
  const quote = {
    ...rest,
    estimated_duration: data.estimated_duration ?? null,
    // Good until the end of that day in Sri Lanka.
    valid_until: data.valid_until ? `${data.valid_until}T23:59:59+05:30` : null,
  }
  const updated = await supabase
    .from('quotations').update(quote)
    .eq('job_request_id', job_request_id).eq('provider_id', provider.id).eq('status', 'pending').select('id')
  if (updated.error) return failed('Your quotation was not saved', updated.error)
  if (!updated.data.length) {
    const inserted = await supabase.from('quotations').insert({ ...quote, job_request_id, provider_id: provider.id })
    if (inserted.error?.code === '23505') return { error: 'You have already sent a quotation for this job.' }
    if (inserted.error?.code === '42501') return { error: 'This job is no longer taking quotations.' }
    if (inserted.error) return failed('Your quotation was not sent', inserted.error)
  }
  refresh()
  return { success: updated.data.length ? 'Saved' : 'Sent' }
}

export async function withdrawQuote(form: FormData): Promise<ActionResult> {
  const { supabase, provider } = await requireProvider()
  const { data, error } = await supabase
    .from('quotations').update({ status: 'withdrawn' })
    .eq('id', String(form.get('id'))).eq('provider_id', provider.id).eq('status', 'pending').select('id')
  if (error) return failed('Your quotation was not withdrawn', error)
  refresh()
  if (!data.length) return { error: 'The customer has already answered this quotation.' }
}

// Enquiries

async function setEnquiry(form: FormData, status: 'read' | 'replied' | 'closed'): Promise<ActionResult> {
  const { supabase, provider } = await requireProvider()
  const { error } = await supabase
    .from('enquiries').update({ status }).eq('id', String(form.get('id'))).eq('provider_id', provider.id)
  if (error) return failed('The enquiry was not updated', error)
  refresh()
}

export async function replyToEnquiry(form: FormData): Promise<ActionResult> {
  return (await setEnquiry(form, 'replied')) ?? openConversation(form)
}
export async function markReplied(form: FormData) {
  return setEnquiry(form, 'replied')
}
export async function closeEnquiry(form: FormData) {
  return setEnquiry(form, 'closed')
}

// Services

const PRICED = ['fixed', 'starting_from', 'hourly', 'daily']
const listingSchema = z
  .object({
    id: z.uuid().optional(),
    title: z.string('Give the service a title.').trim().min(5, 'Use at least 5 letters for the title.').max(100),
    description: z.string('Describe the service.').trim().min(50, 'Describe the service in at least 50 letters.').max(5000),
    category_id: z.uuid('Choose a category.'),
    subcategory_id: z.uuid().nullish().default(null),
    pricing_type: z.enum(['fixed', 'starting_from', 'hourly', 'daily', 'negotiable', 'quotation']),
    price_amount: z.coerce.number('Write the price as a number.').positive('The price must be more than 0.').max(1e9).nullish().default(null),
    location_type: z.enum(['business_location', 'customer_location', 'remote', 'multiple_locations']),
    district: z.string('Choose a district.'),
    city: z.string().max(100).nullish().default(null),
    service_coverage: z.array(z.string()).max(25).default([]),
    experience_required: z.string().trim().max(200).nullish().default(null),
    tags: z.string().max(300).default('').transform((text) => [...new Set(text.split(',').map((tag) => tag.trim()).filter(Boolean))].slice(0, 10)),
  })
  .refine((listing) => !PRICED.includes(listing.pricing_type) || listing.price_amount, 'Write a price, or choose "Quote on request".')

/** Saves the words and returns the id, which the photos need for their folder. */
export async function saveListing(form: FormData): Promise<{ id: string; error?: never } | { error: string; id?: never }> {
  const { supabase, provider } = await requireProvider()
  const parsed = parseForm(listingSchema, form)
  if (parsed.error !== undefined) return { error: parsed.error }
  const { id, ...listing } = parsed.data
  if (!PRICED.includes(listing.pricing_type)) listing.price_amount = null
  if (id) {
    const { data, error } = await supabase.from('service_listings').update(listing).eq('id', id).eq('provider_id', provider.id).select('id')
    if (error) return failed('The service was not saved', error)
    return data.length ? { id } : { error: 'This service no longer exists.' }
  }
  const slug = [generateSlug(listing.title), crypto.randomUUID().slice(0, 6)].filter(Boolean).join('-')
  const { data, error } = await supabase
    .from('service_listings').insert({ ...listing, slug, provider_id: provider.id, status: 'draft' }).select('id').single()
  if (error) return failed('The service was not saved', error)
  return { id: data.id }
}

/** Second step of saving: the photos in order, then on to approval if asked. */
export async function finishListing(id: string, photos: string[], sendForApproval: boolean): Promise<ActionResult> {
  const { supabase, provider } = await requireProvider()
  const { data: listing, error } = await supabase
    .from('service_listings').select('status, main_image_url, images:listing_images (image_url)')
    .eq('id', z.uuid().parse(id)).eq('provider_id', provider.id).maybeSingle()
  if (error) return failed('The photos were not saved', error)
  if (!listing) return { error: 'This service no longer exists.' }

  const before = [listing.main_image_url, ...listing.images.map((image) => image.image_url)]
  const urls = z.array(z.string()).max(8).parse(photos)
  if (!urls.every((url) => before.includes(url) || isOwnUpload(url, 'listing-images', id))) return { error: 'Add the photos again.' }

  const removed = await supabase.from('listing_images').delete().eq('listing_id', id)
  if (removed.error) return failed('The photos were not saved', removed.error)
  if (urls.length) {
    const added = await supabase
      .from('listing_images').insert(urls.map((image_url, index) => ({ listing_id: id, image_url, display_order: index, is_main: index === 0 })))
    if (added.error) return failed('The photos were not saved', added.error)
  }
  const status = sendForApproval && ['draft', 'rejected', 'archived'].includes(listing.status) ? 'pending_approval' : listing.status
  const saved = await supabase
    .from('service_listings').update({ main_image_url: urls[0] ?? null, ...(status !== listing.status && { status }) }).eq('id', id)
  if (saved.error) return failed('The service was not saved', saved.error)
  refresh()
  redirect(`${HOME}/listings`)
}

async function moveListing(form: FormData, status: 'pending_approval' | 'archived'): Promise<ActionResult> {
  const { supabase, provider } = await requireProvider()
  const { error } = await supabase
    .from('service_listings').update({ status }).eq('id', String(form.get('id'))).eq('provider_id', provider.id)
  if (error) return failed('The service was not changed', error)
  refresh()
}
export async function submitListing(form: FormData) {
  return moveListing(form, 'pending_approval')
}
export async function hideListing(form: FormData) {
  return moveListing(form, 'archived')
}

export async function deleteListing(form: FormData): Promise<ActionResult> {
  const { supabase, provider } = await requireProvider()
  const { error } = await supabase
    .from('service_listings').delete().eq('id', String(form.get('id'))).eq('provider_id', provider.id)
  if (error) return failed('The service was not deleted', error)
  refresh()
}

/** Copies the words into a new draft. Photos stay with the original, which owns the files. */
export async function copyListing(form: FormData): Promise<ActionResult> {
  const { supabase, provider } = await requireProvider()
  const { data, error } = await supabase
    .from('service_listings')
    .select('title, description, category_id, subcategory_id, pricing_type, price_amount, location_type, district, city, service_coverage, experience_required, tags')
    .eq('id', String(form.get('id'))).eq('provider_id', provider.id).single()
  if (error) return failed('The service was not copied', error)
  const title = `${data.title} (copy)`.slice(0, 100)
  const copy = await supabase
    .from('service_listings')
    .insert({ ...data, title, slug: `${generateSlug(title)}-${crypto.randomUUID().slice(0, 6)}`, provider_id: provider.id, status: 'draft' })
    .select('id').single()
  if (copy.error) return failed('The service was not copied', copy.error)
  refresh()
  redirect(`${HOME}/listings/${copy.data.id}`)
}

// The business

const phone = z.string().trim().refine(isValidSriLankanPhone, 'Write phone numbers like 077 123 4567 or +94 77 123 4567.').nullish().default(null)
const businessSchema = z.object({
  business_name: z.string('Write your business name.').trim().min(2, 'Write your business name.').max(100),
  short_intro: z.string().trim().max(160).nullish().default(null),
  description: z.string().trim().max(5000).nullish().default(null),
  main_category_id: z.uuid().nullish().default(null),
  other_categories: z.array(z.uuid()).default([]),
  years_experience: z.coerce.number('Write your experience as a number of years.').int().min(0).max(80).nullish().default(null),
  languages: z.array(z.enum(['Sinhala', 'Tamil', 'English'])).default([]),
  service_delivery_types: z.array(z.enum(['business_location', 'customer_location', 'remote', 'multiple_locations'])).default([]),
  district: z.string().nullish().default(null),
  city: z.string().max(100).nullish().default(null),
  service_coverage: z.array(z.string()).max(25).default([]),
  phone,
  whatsapp: phone,
  email: z.email('Check the email address.').nullish().default(null),
  business_logo_url: z.url().optional(),
  cover_image_url: z.url().optional(),
})

export async function saveBusiness(form: FormData): Promise<ActionResult> {
  const { supabase, provider } = await requireProvider()
  const { data, error } = parseForm(businessSchema, form)
  if (error !== undefined) return { error }
  const { other_categories, ...business } = data
  if (business.business_logo_url && !isOwnUpload(business.business_logo_url, 'business-logos', provider.id)) return { error: 'Add the logo again.' }
  if (business.cover_image_url && !isOwnUpload(business.cover_image_url, 'cover-images', provider.id)) return { error: 'Add the cover photo again.' }

  const saved = await supabase.from('provider_profiles').update(business).eq('id', provider.id)
  if (saved.error) return failed('Your profile was not saved', saved.error)

  const categories = [...new Set([business.main_category_id, ...other_categories])].filter((id): id is string => !!id)
  const removed = await supabase.from('provider_categories').delete().eq('provider_id', provider.id)
  const added = removed.error || !categories.length
    ? removed
    : await supabase.from('provider_categories').insert(
        categories.map((category_id) => ({ provider_id: provider.id, category_id, is_primary: category_id === business.main_category_id }))
      )
  if (added.error) return failed('Your trades were not saved', added.error)
  refresh()
  return { success: 'Saved' }
}

export async function askForVerification(): Promise<ActionResult> {
  const { supabase, provider } = await requireProvider()
  const missing = missingDetails(provider)
  if (missing.length) return { error: `First add ${missing.join(', ')}.` }
  const { error } = await supabase
    .from('provider_profiles').update({ verification_status: 'pending' }).eq('id', provider.id).in('verification_status', ['unverified', 'rejected'])
  if (error) return failed('Your request was not sent', error)
  refresh()
}

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

export async function saveHours(form: FormData): Promise<ActionResult> {
  const { supabase, provider } = await requireProvider()
  const availability: Record<string, { is_available: boolean; start_time: string | null; end_time: string | null }> = {}
  for (const day of DAYS) {
    const open = form.get(`${day}-open`) === 'on'
    const start = String(form.get(`${day}-start`) ?? '')
    const end = String(form.get(`${day}-end`) ?? '')
    const name = day[0].toUpperCase() + day.slice(1)
    if (open && !(/^\d\d:\d\d$/.test(start) && /^\d\d:\d\d$/.test(end))) return { error: `Choose both times for ${name}.` }
    if (open && start >= end) return { error: `On ${name}, the closing time must be after the opening time.` }
    availability[day] = { is_available: open, start_time: open ? start : null, end_time: open ? end : null }
  }
  const { error } = await supabase.from('provider_profiles').update({ availability }).eq('id', provider.id)
  if (error) return failed('Your opening hours were not saved', error)
  refresh()
  return { success: 'Saved' }
}

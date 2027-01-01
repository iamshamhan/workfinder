'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { failed, parseForm, type ActionResult } from '@/lib/action-state'
import { requireRole } from '@/lib/auth/session'
import { today } from '@/lib/labels'
import { isValidSriLankanPhone } from '@/lib/utils'

const HOME = '/dashboard/customer'
const refresh = () => revalidatePath(HOME, 'layout')

const money = z.coerce.number('Write the budget as a number.').positive('The budget must be more than 0.').max(1e9, 'That budget is too large.')
const jobSchema = z
  .object({
    id: z.uuid().optional(),
    title: z.string('Give the job a title.').trim().min(5, 'Use at least 5 letters for the title.').max(100),
    description: z.string('Describe the work.').trim().min(20, 'Describe the work in a little more detail.').max(5000),
    category_id: z.uuid('Choose a category.'),
    subcategory_id: z.uuid().optional(),
    district: z.string('Choose a district.'),
    city: z.string().max(100).optional(),
    budget_min: money.optional(),
    budget_max: money.optional(),
    preferred_date: z.iso.date().refine((date) => date >= today(), 'Choose a date that has not passed.').optional(),
    urgency: z.enum(['low', 'normal', 'high', 'urgent']),
    contact_preferences: z.array(z.enum(['call', 'whatsapp', 'email', 'in_app']), 'Choose at least one way to contact you.'),
    reference_images: z.array(z.string().max(300)).max(10).default([]),
  })
  .refine((job) => !job.budget_min || !job.budget_max || job.budget_min <= job.budget_max, 'The highest budget is below the lowest one.')

export async function postJob(form: FormData): Promise<ActionResult> {
  const { supabase, user } = await requireRole('customer')
  const { data, error } = parseForm(jobSchema, form)
  if (error !== undefined) return { error }
  // Photos are shown through private links, so only accept the person's own.
  if (data.reference_images.some((path) => !path.startsWith(`${user.id}/`))) return { error: 'Add the photos again.' }
  const { data: job, error: dbError } = await supabase
    .from('job_requests')
    .insert({ ...data, required_service: data.title, customer_id: user.id })
    .select('id')
    .single()
  if (dbError) return failed('The job was not posted', dbError)
  refresh()
  redirect(`${HOME}/job-requests/${job.id}`)
}

/** Each step is only possible from certain states, which the query checks. */
async function moveJob(form: FormData, to: 'completed' | 'cancelled', from: string[]): Promise<ActionResult> {
  const { supabase, user } = await requireRole('customer')
  const { data, error } = await supabase
    .from('job_requests').update({ status: to })
    .eq('id', String(form.get('id'))).eq('customer_id', user.id).in('status', from).select('id')
  if (error) return failed('The job was not updated', error)
  refresh()
  if (!data.length) return { error: 'This job has already changed. Check its status above.' }
}

export async function completeJob(form: FormData) {
  return moveJob(form, 'completed', ['in_progress'])
}

export async function cancelJob(form: FormData) {
  return moveJob(form, 'cancelled', ['open', 'receiving_offers', 'in_progress'])
}

async function answerQuote(form: FormData, status: 'accepted' | 'rejected'): Promise<ActionResult> {
  const { supabase } = await requireRole('customer')
  const { data, error } = await supabase
    .from('quotations').update({ status }).eq('id', String(form.get('id'))).eq('status', 'pending').select('id')
  if (error) return failed('Your answer was not saved', error)
  refresh()
  if (!data.length) return { error: 'This quotation has already been answered or withdrawn.' }
}

export async function acceptQuote(form: FormData) {
  return answerQuote(form, 'accepted')
}

export async function rejectQuote(form: FormData) {
  return answerQuote(form, 'rejected')
}

const reviewSchema = z.object({
  job_request_id: z.uuid(),
  provider_id: z.uuid(),
  rating: z.coerce.number('Choose a number of stars.').int().min(1).max(5),
  title: z.string().trim().max(120).optional(),
  content: z.string('Write a few words about the work.').trim().min(10, 'Write a few more words about the work.').max(2000),
})

export async function addReview(form: FormData): Promise<ActionResult> {
  const { supabase, user } = await requireRole('customer')
  const { data, error } = parseForm(reviewSchema, form)
  if (error !== undefined) return { error }
  const { error: dbError } = await supabase.from('reviews').insert({ ...data, customer_id: user.id })
  if (dbError?.code === '23505') return { error: 'You have already reviewed this job.' }
  if (dbError) return failed('Your review was not sent', dbError)
  refresh()
}

export async function closeEnquiry(form: FormData): Promise<ActionResult> {
  const { supabase, user } = await requireRole('customer')
  const { error } = await supabase
    .from('enquiries').update({ status: 'closed' }).eq('id', String(form.get('id'))).eq('customer_id', user.id)
  if (error) return failed('The enquiry was not closed', error)
  refresh()
}

/** Saves the provider, or removes them when they are already saved. */
export async function toggleSaved(providerId: string): Promise<ActionResult> {
  const { supabase, user } = await requireRole('customer')
  const removed = await supabase
    .from('saved_providers').delete().eq('customer_id', user.id).eq('provider_id', providerId).select('id')
  if (removed.error) return failed('The provider was not changed', removed.error)
  if (!removed.data.length) {
    const { error } = await supabase.from('saved_providers').insert({ customer_id: user.id, provider_id: providerId })
    if (error) return failed('The provider was not saved', error)
  }
  refresh()
}

const phone = z.string().trim().refine(isValidSriLankanPhone, 'Write phone numbers like 077 123 4567 or +94 77 123 4567.').optional()
const profileSchema = z.object({
  full_name: z.string('Write your name.').trim().min(2, 'Write your name.').max(100),
  phone,
  whatsapp: phone,
  avatar_url: z.url().optional(),
})

export async function saveDetails(form: FormData): Promise<ActionResult> {
  const { supabase, user } = await requireRole('customer')
  const { data, error } = parseForm(profileSchema, form)
  if (error !== undefined) return { error }
  const { error: dbError } = await supabase
    .from('profiles')
    .update({ ...data, phone: data.phone ?? null, whatsapp: data.whatsapp ?? null })
    .eq('user_id', user.id)
  if (dbError) return failed('Your details were not saved', dbError)
  refresh()
  return { success: 'Saved' }
}

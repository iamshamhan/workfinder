'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { failed, parseForm, type ActionResult } from '@/lib/action-state'
import { requireRole } from '@/lib/auth/session'
import { generateSlug } from '@/lib/utils'

// The database rules check again that the person is an active administrator.

type Admin = Awaited<ReturnType<typeof requireRole>>

/** Adds to the admin history. The change itself already happened, so a failure here is only logged. */
async function record({ supabase, user }: Admin, action: string, target_type: string, target_id: string, details: Record<string, unknown>) {
  const { error } = await supabase.from('admin_audit_logs').insert({ admin_id: user.id, action, target_type, target_id, details })
  if (error) console.error('The admin history was not updated:', error)
  // Decisions change the public pages too.
  revalidatePath('/', 'layout')
}

async function notify({ supabase }: Admin, user_id: string, type: string, title: string, message: string, reference_id: string) {
  const { error } = await supabase.from('notifications').insert({ user_id, type, title, message, reference_id })
  if (error) console.error('The notification was not sent:', error)
}

const GONE = { error: 'This no longer exists, or your admin access was removed.' }
const reason = z.string('Write a reason.').trim().min(3, 'Write a reason.').max(1000)
const note = z.string().trim().max(1000).optional()

// Services

const listingSchema = z.discriminatedUnion('status', [
  z.object({ id: z.uuid(), status: z.literal('published') }),
  z.object({ id: z.uuid(), status: z.enum(['rejected', 'suspended']), reason }),
])

export async function decideListing(form: FormData): Promise<ActionResult> {
  const admin = await requireRole('admin')
  const { data, error } = parseForm(listingSchema, form)
  if (error !== undefined) return { error }
  const why = 'reason' in data ? data.reason : null
  const result = await admin.supabase
    .from('service_listings')
    .update({ status: data.status, rejection_reason: why, ...(data.status === 'published' && { published_at: new Date().toISOString() }) })
    .eq('id', data.id).select('title')
  if (result.error) return failed('The service was not changed', result.error)
  if (!result.data.length) return GONE
  await record(admin, `listing_${data.status}`, 'listing', data.id, { name: result.data[0].title, reason: why })
}

// Providers

const providerSchema = z.object({ id: z.uuid(), status: z.enum(['verified', 'rejected', 'unverified']) })

export async function decideProvider(form: FormData): Promise<ActionResult> {
  const admin = await requireRole('admin')
  const { data, error } = parseForm(providerSchema, form)
  if (error !== undefined) return { error }
  const verified = data.status === 'verified'
  const result = await admin.supabase
    .from('provider_profiles')
    .update({ verification_status: data.status, verified_at: verified ? new Date().toISOString() : null, verified_by: verified ? admin.user.id : null })
    .eq('id', data.id).select('business_name')
  if (result.error) return failed('The provider was not changed', result.error)
  if (!result.data.length) return GONE
  await record(admin, `provider_${data.status}`, 'provider', data.id, { name: result.data[0].business_name })
}

// People

const userSchema = z.discriminatedUnion('status', [
  z.object({ id: z.uuid(), status: z.literal('active') }),
  z.object({ id: z.uuid(), status: z.literal('suspended'), reason }),
])

export async function setUserStatus(form: FormData): Promise<ActionResult> {
  const admin = await requireRole('admin')
  const { data, error } = parseForm(userSchema, form)
  if (error !== undefined) return { error }
  if (data.id === admin.user.id) return { error: "You can't suspend your own account." }
  const result = await admin.supabase
    .from('profiles').update({ status: data.status }).eq('user_id', data.id).neq('role', 'admin').select('full_name')
  if (result.error) return failed('The account was not changed', result.error)
  if (!result.data.length) return { error: "Administrators can't be suspended here." }
  const why = 'reason' in data ? data.reason : null
  if (why) await notify(admin, data.id, 'account_suspended', 'Account suspended', why, data.id)
  else await notify(admin, data.id, 'account_reinstated', 'Account active again', 'You can use WorkFind as before.', data.id)
  await record(admin, `user_${data.status}`, 'user', data.id, { name: result.data[0].full_name, reason: why })
}

// Reviews

const reviewSchema = z.discriminatedUnion('status', [
  z.object({ id: z.uuid(), status: z.literal('published') }),
  z.object({ id: z.uuid(), status: z.literal('hidden'), reason }),
])

export async function decideReview(form: FormData): Promise<ActionResult> {
  const admin = await requireRole('admin')
  const { data, error } = parseForm(reviewSchema, form)
  if (error !== undefined) return { error }
  const why = 'reason' in data ? data.reason : null
  const result = await admin.supabase
    .from('reviews').update({ status: data.status, moderation_note: why }).eq('id', data.id).select('title, content')
  if (result.error) return failed('The review was not changed', result.error)
  if (!result.data.length) return GONE
  const [review] = result.data
  await record(admin, `review_${data.status}`, 'review', data.id, { name: review.title || review.content.slice(0, 60), reason: why })
}

// Reports

const reportSchema = z.object({ id: z.uuid(), status: z.enum(['under_review', 'resolved', 'dismissed']), reason: note })

export async function decideReport(form: FormData): Promise<ActionResult> {
  const admin = await requireRole('admin')
  const { data, error } = parseForm(reportSchema, form)
  if (error !== undefined) return { error }
  const closed = data.status !== 'under_review'
  const result = await admin.supabase
    .from('reports')
    .update({
      status: data.status,
      moderator_id: admin.user.id,
      resolved_at: closed ? new Date().toISOString() : null,
      ...(data.reason && { moderation_note: data.reason }),
    })
    .eq('id', data.id).select('reporter_id')
  if (result.error) return failed('The report was not changed', result.error)
  if (!result.data.length) return GONE
  if (closed) {
    await notify(admin, result.data[0].reporter_id, 'report_resolved', 'We looked at your report',
      data.status === 'resolved' ? 'Thank you. We have dealt with the problem you reported.' : 'Thank you. We checked it and did not find anything against our rules.', data.id)
  }
  await record(admin, `report_${data.status}`, 'report', data.id, { reason: data.reason ?? null })
}

// Categories

const categorySchema = z.object({
  id: z.uuid().optional(),
  parent: z.uuid().optional(),
  name: z.string('Write a name.').trim().min(2, 'Write a name.').max(60),
  description: z.string().trim().max(300).nullish().default(null),
  display_order: z.coerce.number('Write the position as a number.').int().min(0).max(999).default(0),
  is_active: z.literal('on').optional().transform(Boolean),
})

/** Saves a category, or a kind of work inside one when "parent" is sent. */
export async function saveCategory(form: FormData): Promise<ActionResult> {
  const admin = await requireRole('admin')
  const { data, error } = parseForm(categorySchema, form)
  if (error !== undefined) return { error }
  const { id, parent, ...category } = data
  const table = admin.supabase.from(parent ? 'subcategories' : 'categories')
  // The address of a category stays the same when it is renamed, so links keep working.
  const slug = generateSlug(category.name)
  if (!id && !slug) return { error: 'Use some English letters in the name, because it becomes part of the address.' }
  const result = await (id
    ? table.update(category).eq('id', id).select('id')
    : table.insert({ ...category, slug, ...(parent && { category_id: parent }) }).select('id'))
  if (result.error?.code === '23505') return { error: 'There is already one with this name.' }
  if (result.error) return failed('The category was not saved', result.error)
  if (!result.data.length) return GONE
  await record(admin, id ? 'category_changed' : 'category_added', 'category', result.data[0].id, { name: category.name })
  return { success: 'Saved' }
}

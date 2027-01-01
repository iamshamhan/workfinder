'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { failed, parseForm, type ActionResult } from '@/lib/action-state'
import { requireUser } from '@/lib/auth/session'

const conversationSchema = z.object({
  user_id: z.uuid(),
  listing_id: z.uuid().optional(),
  job_request_id: z.uuid().optional(),
})

/** Opens the conversation with someone, starting one if there is none yet. */
export async function openConversation(form: FormData): Promise<ActionResult> {
  const { supabase, profile } = await requireUser()
  const { data, error } = parseForm(conversationSchema, form)
  if (error !== undefined) return { error }
  const { data: id, error: dbError } = await supabase.rpc('get_or_create_conversation', {
    p_other_user_id: data.user_id,
    p_listing_id: data.listing_id ?? null,
    p_job_request_id: data.job_request_id ?? null,
  })
  if (dbError) return failed('The conversation could not be opened', dbError)
  redirect(`/dashboard/${profile.role}/messages?conversation=${id}`)
}

const messageSchema = z.object({
  conversation_id: z.uuid(),
  content: z.string('Write a message first.').trim().min(1, 'Write a message first.').max(4000, 'That message is too long.'),
  message_type: z.enum(['text', 'image', 'file']).default('text'),
  reply_to_id: z.uuid().optional(),
})

export async function sendMessage(message: z.input<typeof messageSchema>): Promise<ActionResult> {
  const { supabase, user } = await requireUser()
  const parsed = messageSchema.safeParse(message)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const { data } = parsed
  // A file message holds the file's place in storage, which belongs to one conversation.
  if (data.message_type !== 'text' && !data.content.startsWith(`${data.conversation_id}/`)) return { error: 'Add the file again.' }
  const { error } = await supabase.from('messages').insert({ ...data, sender_id: user.id })
  if (error) return failed('The message was not sent', error)
  revalidatePath('/dashboard', 'layout')
}

/** Marks what the other person wrote as read. */
export async function markConversationRead(id: string): Promise<ActionResult> {
  const { supabase, user } = await requireUser()
  const { error } = await supabase
    .from('messages').update({ read_at: new Date().toISOString() })
    .eq('conversation_id', id).neq('sender_id', user.id).is('read_at', null)
  if (error) return failed('The messages were not marked as read', error)
  revalidatePath('/dashboard', 'layout')
}

export async function deleteMessage(id: string): Promise<ActionResult> {
  const { supabase, user } = await requireUser()
  const { data, error } = await supabase.from('messages').delete().eq('id', id).eq('sender_id', user.id).select('id')
  if (error) return failed('The message was not deleted', error)
  if (!data.length) return { error: 'You can only delete messages you sent.' }
  revalidatePath('/dashboard', 'layout')
}

/** Marks one notification read, or all of them. */
export async function markNotificationsRead(id?: string): Promise<ActionResult> {
  const { supabase, user } = await requireUser()
  let query = supabase
    .from('notifications')
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq('user_id', user.id)
    .eq('is_read', false)
  if (id) query = query.eq('id', id)
  const { error } = await query
  if (error) return failed('The notifications were not updated', error)
  revalidatePath('/notifications')
}

const reportSchema = z.object({
  reported_type: z.enum(['user', 'listing', 'review', 'message']),
  reported_id: z.uuid(),
  reason: z.enum(
    ['inappropriate_content', 'spam', 'fake_profile', 'misleading_information', 'harassment', 'fraud', 'poor_service', 'other'],
    'Choose a reason.'
  ),
  description: z.string().trim().max(2000).optional(),
})

export async function sendReport(form: FormData): Promise<ActionResult> {
  const { supabase, user } = await requireUser()
  const { data, error } = parseForm(reportSchema, form)
  if (error !== undefined) return { error }
  const { error: dbError } = await supabase.from('reports').insert({ ...data, reporter_id: user.id })
  if (dbError) return failed('Your report was not sent', dbError)
  return { success: 'Thank you. We will look into it.' }
}

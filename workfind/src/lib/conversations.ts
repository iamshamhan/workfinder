import type { Message, UserRole } from '@/types'

/** The parts of a person that the other side of a chat may see. */
const PARTICIPANT_FIELDS = `
  user_id, full_name, avatar_url, role,
  provider:provider_profiles!provider_profiles_user_id_fkey (id, business_name, business_logo_url)
`

export const CONVERSATION_SELECT = `
  id, last_message_at, participant_1_id, participant_2_id,
  participant_1:profiles!conversations_participant_1_id_fkey (${PARTICIPANT_FIELDS}),
  participant_2:profiles!conversations_participant_2_id_fkey (${PARTICIPANT_FIELDS}),
  listing:service_listings!conversations_listing_id_fkey (id, title),
  job_request:job_requests!conversations_job_request_id_fkey (id, title),
  last_message:messages!messages_conversation_id_fkey (sender_id, content, message_type, created_at)
`

type Participant = {
  user_id: string
  full_name: string | null
  avatar_url: string | null
  role: UserRole
  provider: { id: string; business_name: string; business_logo_url: string | null } | null
}

export type ConversationRow = {
  id: string
  last_message_at: string
  participant_1_id: string
  participant_1: Participant | null
  participant_2: Participant | null
  listing: { id: string; title: string } | null
  job_request: { id: string; title: string } | null
  last_message: Pick<Message, 'sender_id' | 'content' | 'message_type' | 'created_at'>[]
}

/** The other person in a chat, under their business name when they are a provider. */
export function otherPerson(conversation: ConversationRow, userId: string) {
  const person = conversation.participant_1_id === userId ? conversation.participant_2 : conversation.participant_1
  return {
    name: person?.provider?.business_name || person?.full_name || 'Someone who left WorkFind',
    photo: person?.provider?.business_logo_url || person?.avatar_url || null,
    providerId: person?.provider?.id ?? null,
  }
}

/** Uploaded files are stored as "<conversation>/<8 random letters>-<name>". */
export const fileName = (path: string) => path.split('/').pop()!.slice(9)

export function preview(message: Pick<Message, 'content' | 'message_type'> | undefined) {
  if (!message) return 'No messages yet'
  if (message.message_type === 'image') return 'Photo'
  if (message.message_type === 'file') return fileName(message.content)
  return message.content
}

// Shared by the customer and provider message routes.

/** The parts of a person that the other side of a chat may see. */
export const PARTICIPANT_FIELDS = `
  id, user_id, full_name, avatar_url, role,
  provider:provider_profiles!provider_profiles_user_id_fkey (
    business_name, business_logo_url, verification_status, district, city
  )
`

export const CONVERSATION_SELECT = `
  *,
  participant_1:profiles!conversations_participant_1_id_fkey (${PARTICIPANT_FIELDS}),
  participant_2:profiles!conversations_participant_2_id_fkey (${PARTICIPANT_FIELDS}),
  listing:service_listings!conversations_listing_id_fkey (id, title, main_image_url),
  job_request:job_requests!conversations_job_request_id_fkey (id, title),
  last_message:messages!messages_conversation_id_fkey (
    id, conversation_id, sender_id, content, message_type, read_at, created_at
  )
`

/** Moves the business details up beside the person's own. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function flattenParticipant(person: any) {
  if (!person) {
    return { full_name: 'Deleted user', avatar_url: null, role: 'customer' }
  }
  const { provider, ...rest } = person
  return { ...provider, ...rest }
}

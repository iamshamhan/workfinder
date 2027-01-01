import { openConversation } from '@/app/dashboard/actions'
import type { ButtonProps } from '@/components/ui/Button'
import { ActionForm } from './ActionForm'

export function MessageButton({
  userId,
  jobId,
  listingId,
  label = 'Message',
  variant = 'outline',
}: {
  userId: string
  jobId?: string | null
  listingId?: string | null
  label?: string
  variant?: ButtonProps['variant']
}) {
  return (
    <ActionForm action={openConversation} submit={label} submitProps={{ variant, size: 'sm' }}>
      <input type="hidden" name="user_id" value={userId} />
      {jobId && <input type="hidden" name="job_request_id" value={jobId} />}
      {listingId && <input type="hidden" name="listing_id" value={listingId} />}
    </ActionForm>
  )
}

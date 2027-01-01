import type { Notification, UserRole } from '@/types'

/** Where a notification leads, for the person reading it. */
export function notificationHref(notification: Pick<Notification, 'type' | 'reference_id'>, role: UserRole) {
  const base = `/dashboard/${role}`
  switch (notification.type) {
    case 'new_message': return `${base}/messages?conversation=${notification.reference_id}`
    case 'new_enquiry': return `${base}/enquiries`
    case 'new_quotation':
    case 'quotation_accepted':
    case 'quotation_rejected': return `${base}/quotations`
    case 'listing_approved':
    case 'listing_rejected':
    case 'listing_suspended': return `${base}/listings`
    case 'review_received': return `${base}/reviews`
    case 'report_filed':
    case 'report_resolved': return role === 'admin' ? `${base}/reports` : base
    default: return base
  }
}

import type { Metadata } from 'next'
import Link from 'next/link'
import { markNotificationsRead } from '@/app/dashboard/actions'
import { ActionForm } from '@/components/dashboard/ActionForm'
import { Empty, PageHeader, Row, Rows } from '@/components/dashboard/kit'
import { requireUser } from '@/lib/auth/session'
import { notificationHref } from '@/lib/notifications'
import { cn, formatDate } from '@/lib/utils'
import type { Notification } from '@/types'

export const metadata: Metadata = { title: 'Notifications' }

async function markAllRead() {
  'use server'
  return markNotificationsRead()
}

export default async function NotificationsPage() {
  const { supabase, user, profile } = await requireUser()
  const { data, error } = await supabase
    .from('notifications').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(100)
  if (error) throw error
  const notifications = data as Notification[]

  return (
    <div className="container max-w-3xl py-10">
      <PageHeader
        title="Notifications"
        back={{ href: `/dashboard/${profile.role}`, label: 'Dashboard' }}
        action={notifications.some((item) => !item.is_read) && (
          <ActionForm action={markAllRead} submit="Mark all as read" submitProps={{ variant: 'outline', size: 'sm' }} />
        )}
      />
      {notifications.length === 0 ? (
        <Empty title="Nothing yet">New quotes, messages and replies will show here.</Empty>
      ) : (
        <Rows>
          {notifications.map((item) => (
            <Row key={item.id} className={cn('relative hover:bg-secondary-50', !item.is_read && 'bg-accent-50')}>
              <div className="flex items-baseline justify-between gap-3">
                <Link href={notificationHref(item, profile.role)} className="font-medium text-secondary-900 after:absolute after:inset-0">{item.title}</Link>
                <span className="shrink-0 text-sm text-secondary-500">{formatDate(item.created_at)}</span>
              </div>
              <p className="mt-0.5 text-secondary-600">{item.message}</p>
            </Row>
          ))}
        </Rows>
      )}
    </div>
  )
}

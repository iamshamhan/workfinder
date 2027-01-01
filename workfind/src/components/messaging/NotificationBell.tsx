'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { formatDistanceToNow } from 'date-fns'
import { Bell } from 'lucide-react'
import { markNotificationsRead } from '@/app/dashboard/actions'
import { useAuth } from '@/lib/auth/context'
import { notificationHref } from '@/lib/notifications'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import type { Notification } from '@/types'

const SHOWN = 8

export default function NotificationBell({ userId }: { userId: string }) {
  const { profile } = useAuth()
  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])
  const [items, setItems] = useState<Notification[]>([])
  const [unread, setUnread] = useState(0)
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    let active = true
    async function load() {
      const [latest, count] = await Promise.all([
        supabase.from('notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(SHOWN),
        supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('is_read', false),
      ])
      if (!active) return
      setItems(latest.data ?? [])
      setUnread(count.count ?? 0)
    }
    load()
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, load)
      .subscribe()
    return () => {
      active = false
      supabase.removeChannel(channel)
    }
  }, [supabase, userId])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open])

  function markRead(id?: string) {
    setItems((current) => current.map((item) => (!id || item.id === id ? { ...item, is_read: true } : item)))
    setUnread((count) => (id ? Math.max(0, count - 1) : 0))
    markNotificationsRead(id).then(() => router.refresh())
  }

  return (
    <div ref={rootRef} className="sm:relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        className="relative flex h-11 w-11 items-center justify-center rounded-lg text-secondary-700 hover:bg-secondary-100"
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {unread > 0 && (
          <span className="absolute right-1 top-1 min-w-5 rounded-full bg-error-600 px-1 text-center text-xs font-semibold leading-5 text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="animate-slide-down absolute inset-x-4 top-full mt-2 rounded-xl border border-secondary-200 bg-white shadow-lg sm:left-auto sm:right-0 sm:w-96">
          <div className="flex items-center justify-between border-b border-secondary-200 px-4 py-3">
            <p className="font-semibold text-secondary-900">Notifications</p>
            {unread > 0 && (
              <button type="button" onClick={() => markRead()} className="text-sm font-semibold text-primary-700 underline underline-offset-4">
                Mark all as read
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="px-4 py-8 text-secondary-600">Nothing yet. New quotes, messages and replies will show here.</p>
          ) : (
            <ul className="max-h-96 divide-y divide-secondary-100 overflow-y-auto">
              {items.map((item) => (
                <li key={item.id}>
                  <Link
                    href={notificationHref(item, profile?.role ?? 'customer')}
                    onClick={() => {
                      setOpen(false)
                      if (!item.is_read) markRead(item.id)
                    }}
                    className={cn('block px-4 py-3 hover:bg-secondary-50', !item.is_read && 'bg-accent-50')}
                  >
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="font-medium text-secondary-900">{item.title}</span>
                      <span className="shrink-0 text-xs text-secondary-500">
                        {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}
                      </span>
                    </span>
                    <span className="mt-0.5 line-clamp-2 text-sm text-secondary-600">{item.message}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link href="/notifications" onClick={() => setOpen(false)} className="block border-t border-secondary-200 px-4 py-3 text-sm font-semibold text-primary-700">
            See all notifications
          </Link>
        </div>
      )}
    </div>
  )
}

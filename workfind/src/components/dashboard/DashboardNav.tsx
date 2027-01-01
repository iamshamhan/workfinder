'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  BarChart2, Bookmark, Briefcase, CalendarClock, ClipboardList, FileText, Flag, History, Home,
  LayoutGrid, MessageSquare, Settings, ShieldCheck, Star, Store, User, Users, Inbox,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { UserRole } from '@/types'

const NAV: Record<UserRole, [string, string, typeof Home][]> = {
  customer: [
    ['', 'Overview', Home],
    ['/job-requests', 'My jobs', Briefcase],
    ['/quotations', 'Quotations', FileText],
    ['/messages', 'Messages', MessageSquare],
    ['/enquiries', 'Enquiries', Inbox],
    ['/saved', 'Saved providers', Bookmark],
    ['/reviews', 'Reviews', Star],
    ['/profile', 'My details', User],
  ],
  provider: [
    ['', 'Overview', Home],
    ['/job-requests', 'Find jobs', Briefcase],
    ['/quotations', 'My quotations', FileText],
    ['/enquiries', 'Enquiries', Inbox],
    ['/messages', 'Messages', MessageSquare],
    ['/listings', 'My services', ClipboardList],
    ['/reviews', 'Reviews', Star],
    ['/analytics', 'Results', BarChart2],
    ['/availability', 'Opening hours', CalendarClock],
    ['/profile', 'Business profile', Store],
  ],
  admin: [
    ['', 'Overview', Home],
    ['/listings', 'Services', ClipboardList],
    ['/providers', 'Providers', ShieldCheck],
    ['/reviews', 'Reviews', Star],
    ['/reports', 'Reports', Flag],
    ['/users', 'People', Users],
    ['/categories', 'Categories', LayoutGrid],
    ['/analytics', 'Results', BarChart2],
    ['/audit-logs', 'Admin history', History],
    ['/settings', 'My account', Settings],
  ],
}

export function DashboardNav({ role, unread }: { role: UserRole; unread: number }) {
  const pathname = usePathname()
  const base = `/dashboard/${role}`
  const currentRef = useRef<HTMLAnchorElement>(null)

  // On a phone the menu scrolls sideways; keep the current page in view.
  useEffect(() => {
    const link = currentRef.current
    const list = link?.closest('ul')
    if (link && list) list.scrollLeft = link.offsetLeft - list.clientWidth / 2 + link.clientWidth / 2
  }, [pathname])

  return (
    <nav aria-label="Dashboard" className="border-b border-secondary-200 lg:border-0">
      <ul className="relative flex gap-1 overflow-x-auto py-2 [scrollbar-width:none] lg:sticky lg:top-24 lg:flex-col lg:py-0">
        {NAV[role].map(([path, label, Icon]) => {
          const href = base + path
          const isCurrent = path ? pathname === href || pathname.startsWith(`${href}/`) : pathname === base
          return (
            <li key={href} className="shrink-0">
              <Link
                ref={isCurrent ? currentRef : undefined}
                href={href}
                aria-current={isCurrent ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium',
                  isCurrent ? 'bg-accent-400 text-secondary-900' : 'text-secondary-600 hover:bg-secondary-100 hover:text-secondary-900'
                )}
              >
                <Icon className="hidden h-5 w-5 shrink-0 lg:block" aria-hidden="true" />
                <span className="whitespace-nowrap">{label}</span>
                {path === '/messages' && unread > 0 && (
                  <span className="ml-auto rounded-full bg-primary-600 px-2 text-sm font-semibold text-white">
                    {unread}<span className="visually-hidden"> unread</span>
                  </span>
                )}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

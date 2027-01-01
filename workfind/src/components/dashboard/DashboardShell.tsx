import type { ReactNode } from 'react'
import { requireRole } from '@/lib/auth/session'
import type { UserRole } from '@/types'
import { DashboardNav } from './DashboardNav'

export async function DashboardShell({ role, children }: { role: UserRole; children: ReactNode }) {
  const { supabase, user, profile } = await requireRole(role)
  // An administrator can read every message, so there is no "unread" for them.
  const { count } = role === 'admin'
    ? { count: 0 }
    : await supabase.from('messages').select('id', { count: 'exact', head: true }).neq('sender_id', user.id).is('read_at', null)

  return (
    <div className="container pb-16 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12 lg:pt-10">
      <DashboardNav role={role} unread={count ?? 0} />
      <div className="min-w-0 pt-8 lg:pt-0">
        {profile.status !== 'active' && (
          <p role="status" className="mb-8 rounded-xl bg-error-50 p-4 text-error-800">
            Your account is {profile.status === 'banned' ? 'banned' : 'suspended'}. You can read what is here, but you can&apos;t
            send or change anything. <a href="/contact" className="font-semibold underline underline-offset-4">Contact us</a> if you think this is a mistake.
          </p>
        )}
        {children}
      </div>
    </div>
  )
}

import type { Metadata } from 'next'
import Link from 'next/link'
import { ListTools, Pager } from '@/components/dashboard/admin/ListTools'
import { Empty, PageHeader, Row, Rows } from '@/components/dashboard/kit'
import { requireRole } from '@/lib/auth/session'
import { PAGE_SIZE, readFilters, targetHref } from '@/lib/dashboard/admin'
import { formatDate } from '@/lib/utils'
import type { AdminAuditLog } from '@/types'

export const metadata: Metadata = { title: 'Admin history' }

const BASE = '/dashboard/admin/audit-logs'
const TABS: [string, string][] = [['', 'Everything'], ['listing', 'Services'], ['provider', 'Providers'], ['review', 'Reviews'], ['report', 'Reports'], ['user', 'People'], ['category', 'Categories']]
const ACTIONS: Record<string, string> = {
  listing_published: 'approved the service',
  listing_rejected: 'did not accept the service',
  listing_suspended: 'suspended the service',
  provider_verified: 'verified',
  provider_rejected: 'did not verify',
  provider_unverified: 'removed verification from',
  user_suspended: 'suspended',
  user_active: 'made active again',
  review_published: 'published the review',
  review_hidden: 'hid the review',
  report_under_review: 'started looking into',
  report_resolved: 'resolved',
  report_dismissed: 'dismissed',
  category_added: 'added the category',
  category_changed: 'changed the category',
}

export default async function AdminHistoryPage({ searchParams }: PageProps<'/dashboard/admin/audit-logs'>) {
  const { supabase } = await requireRole('admin')
  const filters = await readFilters(searchParams, TABS)
  let query = supabase.from('admin_audit_logs').select('*, admin:profiles!admin_audit_logs_admin_id_fkey (full_name)')
  if (filters.status) query = query.eq('target_type', filters.status)
  const { data, error } = await query.order('created_at', { ascending: false }).range(...filters.range)
  if (error) throw error
  const logs = data as unknown as (AdminAuditLog & { admin: { full_name: string | null } | null })[]

  return (
    <>
      <PageHeader title="Admin history" description="Every decision made here, and who made it." />
      <ListTools base={BASE} tabs={TABS} filters={{ ...filters, id: '' }} />
      {logs.length === 0 ? (
        <Empty title="Nothing here yet" />
      ) : (
        <Rows>
          {logs.slice(0, PAGE_SIZE).map((log) => {
            const href = targetHref(log.target_type, log.target_id)
            const name = typeof log.details.name === 'string' && log.details.name ? log.details.name : `a ${log.target_type}`
            return (
              <Row key={log.id}>
                <p className="text-secondary-800">
                  <span className="font-medium text-secondary-900">{log.admin?.full_name ?? 'An admin'}</span>{' '}
                  {ACTIONS[log.action] ?? log.action.replaceAll('_', ' ')}{' '}
                  {href ? <Link href={href} className="font-medium text-primary-700 underline underline-offset-4">{name}</Link> : name}
                </p>
                {typeof log.details.reason === 'string' && <p className="mt-1 max-w-prose text-secondary-600">{log.details.reason}</p>}
                <p className="mt-1 text-sm text-secondary-500">
                  {formatDate(log.created_at)}, {new Date(log.created_at).toLocaleTimeString('en-LK', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Colombo' })}
                </p>
              </Row>
            )
          })}
        </Rows>
      )}
      <Pager base={BASE} filters={filters} loaded={logs.length} />
    </>
  )
}

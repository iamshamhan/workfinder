import type { Metadata } from 'next'
import Link from 'next/link'
import { decideReport } from '@/app/dashboard/admin/actions'
import { ActionForm } from '@/components/dashboard/ActionForm'
import { ListTools, Pager } from '@/components/dashboard/admin/ListTools'
import { ReasonButton } from '@/components/dashboard/admin/ReasonButton'
import { Empty, PageHeader, Row, Rows, Status } from '@/components/dashboard/kit'
import { requireRole } from '@/lib/auth/session'
import { PAGE_SIZE, readFilters, targetHref } from '@/lib/dashboard/admin'
import { REPORT_REASONS } from '@/lib/labels'
import { formatDate } from '@/lib/utils'
import type { Report } from '@/types'

export const metadata: Metadata = { title: 'Reports' }

const BASE = '/dashboard/admin/reports'
const TABS: [string, string][] = [['', 'To look into'], ['resolved', 'Resolved'], ['dismissed', 'Dismissed'], ['all', 'All']]
const KINDS = { user: 'Person', listing: 'Service', review: 'Review', message: 'Message' }
type FullReport = Report & { reporter: { full_name: string | null } | null }

export default async function AdminReportsPage({ searchParams }: PageProps<'/dashboard/admin/reports'>) {
  const { supabase } = await requireRole('admin')
  const filters = await readFilters(searchParams, TABS)
  let query = supabase.from('reports').select('*, reporter:profiles!reports_reporter_id_fkey (full_name)')
  if (filters.id) query = query.eq('id', filters.id)
  else if (filters.status !== 'all') query = query.in('status', filters.status ? [filters.status] : ['pending', 'under_review'])
  const { data, error } = await query.order('created_at', { ascending: false }).range(...filters.range)
  if (error) throw error
  const reports = data as unknown as FullReport[]

  // A report points at one of four tables, so the names are looked up separately.
  const ids = (type: Report['reported_type']) => reports.filter((report) => report.reported_type === type).map((report) => report.reported_id)
  const [people, listings, reviews, messages] = await Promise.all([
    supabase.from('profiles').select('user_id, full_name').in('user_id', ids('user')),
    supabase.from('service_listings').select('id, title').in('id', ids('listing')),
    supabase.from('reviews').select('id, content').in('id', ids('review')),
    supabase.from('messages').select('id, content').in('id', ids('message')),
  ])
  const names = new Map<string, string>([
    ...(people.data ?? []).map((row) => [row.user_id, row.full_name ?? 'No name'] as const),
    ...(listings.data ?? []).map((row) => [row.id, row.title] as const),
    ...[...(reviews.data ?? []), ...(messages.data ?? [])].map((row) => [row.id, row.content] as const),
  ])

  return (
    <>
      <PageHeader title="Reports" />
      <ListTools base={BASE} tabs={TABS} filters={filters} />
      {reports.length === 0 ? (
        <Empty title={filters.status || filters.id ? 'No reports here' : 'No reports to look into'} />
      ) : (
        <Rows>
          {reports.slice(0, PAGE_SIZE).map((report) => {
            const id = <input type="hidden" name="id" value={report.id} />
            const href = targetHref(report.reported_type, report.reported_id)
            const name = names.get(report.reported_id)
            return (
              <Row key={report.id}>
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-semibold text-secondary-900">{REPORT_REASONS[report.reason]}</h2>
                  <Status value={report.status} />
                </div>
                <p className="mt-1 line-clamp-2 max-w-prose text-secondary-700">
                  {KINDS[report.reported_type]}:{' '}
                  {name === undefined ? 'deleted since' : href ? <Link href={href} className="font-medium text-primary-700 underline underline-offset-4">{name}</Link> : name}
                </p>
                <p className="mt-0.5 text-sm text-secondary-500">Reported by {report.reporter?.full_name ?? 'someone'} on {formatDate(report.created_at)}</p>
                {report.description && <p className="mt-3 max-w-prose whitespace-pre-line text-secondary-800">{report.description}</p>}
                {report.moderation_note && <p className="mt-2 max-w-prose text-secondary-600">Note: {report.moderation_note}</p>}
                {['pending', 'under_review'].includes(report.status) && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <ReasonButton action={decideReport} label="Resolve" title="Resolve this report" question="What did you do about it? (optional)" hint="Only admins see this note." optional variant="primary">
                      {id}<input type="hidden" name="status" value="resolved" />
                    </ReasonButton>
                    <ReasonButton action={decideReport} label="Dismiss" title="Dismiss this report" question="Why is no action needed? (optional)" hint="Only admins see this note." optional>
                      {id}<input type="hidden" name="status" value="dismissed" />
                    </ReasonButton>
                    {report.status === 'pending' && (
                      <ActionForm action={decideReport} submit="I'm looking into it" submitProps={{ size: 'sm', variant: 'ghost' }}>{id}<input type="hidden" name="status" value="under_review" /></ActionForm>
                    )}
                  </div>
                )}
              </Row>
            )
          })}
        </Rows>
      )}
      <Pager base={BASE} filters={filters} loaded={reports.length} />
    </>
  )
}

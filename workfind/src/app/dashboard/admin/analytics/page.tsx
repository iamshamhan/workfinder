import type { Metadata } from 'next'
import { Bars, countByMonth, Figures } from '@/components/dashboard/Figures'
import { FilterTabs, PageHeader, Section } from '@/components/dashboard/kit'
import { requireRole } from '@/lib/auth/session'
import { first } from '@/lib/utils'

export const metadata: Metadata = { title: 'Results' }

const DAY = 24 * 60 * 60 * 1000
const COUNTED = {
  new_users: 'New people',
  new_providers: 'New providers',
  new_listings: 'New services',
  total_enquiries: 'Enquiries',
  new_reviews: 'Reviews',
  new_reports: 'Reports',
} as const
type Key = keyof typeof COUNTED
type DayStats = { date: string } & Record<Key, number>

export default async function AdminResultsPage({ searchParams }: PageProps<'/dashboard/admin/analytics'>) {
  const { supabase } = await requireRole('admin')
  const days = first((await searchParams).days) === '7' ? 7 : 30
  const now = Date.now()
  const { data, error } = await supabase.rpc('get_daily_stats', {
    start_date: new Date(now - 190 * DAY).toISOString(),
    end_date: new Date(now).toISOString(),
  })
  if (error) throw error
  const stats = data as DayStats[]
  const since = new Date(now - days * DAY).toISOString().slice(0, 10)
  const recent = stats.filter((day) => day.date > since)
  const byMonth = (key: Key) => countByMonth(stats.flatMap((day) => Array<string>(Number(day[key])).fill(`${day.date}T12:00:00Z`)))

  return (
    <>
      <PageHeader title="Results" />
      <FilterTabs base="/dashboard/admin/analytics" name="days" current={days === 7 ? '7' : ''} options={[['', 'Last 30 days'], ['7', 'Last 7 days']]} />
      <Figures items={(Object.keys(COUNTED) as Key[]).map((key) => [COUNTED[key], recent.reduce((sum, day) => sum + Number(day[key]), 0)])} />
      <Section title="New people each month"><Bars rows={byMonth('new_users')} /></Section>
      <Section title="Enquiries each month"><Bars rows={byMonth('total_enquiries')} /></Section>
    </>
  )
}

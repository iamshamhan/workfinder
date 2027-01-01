import type { Metadata } from 'next'
import Link from 'next/link'
import { Figures } from '@/components/dashboard/Figures'
import { Empty, PageHeader, Row, Rows, Section } from '@/components/dashboard/kit'
import { requireRole } from '@/lib/auth/session'

export const metadata: Metadata = { title: 'Admin' }

export default async function AdminOverview() {
  const { supabase } = await requireRole('admin')
  const count = (table: string) => supabase.from(table).select('id', { count: 'exact', head: true })
  const results = await Promise.all([
    count('service_listings').eq('status', 'pending_approval'),
    count('provider_profiles').eq('verification_status', 'pending'),
    count('reviews').in('status', ['pending', 'flagged']),
    count('reports').in('status', ['pending', 'under_review']),
    count('profiles'),
    count('provider_profiles').eq('verification_status', 'verified'),
    count('service_listings').eq('status', 'published'),
    count('job_requests').in('status', ['open', 'receiving_offers', 'in_progress']),
  ])
  const error = results.find((result) => result.error)?.error
  if (error) throw error
  const [listings, providers, reviews, reports, people, verified, published, jobs] = results.map((result) => result.count ?? 0)

  const waiting = ([
    [listings, 'service to approve', 'services to approve', 'listings'],
    [providers, 'provider to verify', 'providers to verify', 'providers'],
    [reviews, 'review to check', 'reviews to check', 'reviews'],
    [reports, 'report to look into', 'reports to look into', 'reports'],
  ] as const).filter(([number]) => number > 0)

  return (
    <>
      <PageHeader title="Admin" />
      <Section title="Waiting for you">
        {waiting.length ? (
          <Rows>
            {waiting.map(([number, one, many, page]) => (
              <Row key={page} className="relative hover:bg-secondary-50">
                <Link href={`/dashboard/admin/${page}`} className="text-lg text-secondary-900 after:absolute after:inset-0">
                  <span className="font-semibold tabular-nums">{number}</span> {number === 1 ? one : many}
                </Link>
              </Row>
            ))}
          </Rows>
        ) : (
          <Empty title="Nothing is waiting">New services, providers, reviews and reports appear here when they need a decision.</Empty>
        )}
      </Section>
      <Section title="WorkFind now">
        <Figures items={[['People', people], ['Verified providers', verified], ['Published services', published], ['Jobs in progress or open', jobs]]} />
      </Section>
    </>
  )
}

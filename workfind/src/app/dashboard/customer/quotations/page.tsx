import type { Metadata } from 'next'
import { QuoteCard } from '@/components/dashboard/customer/QuoteCard'
import { Empty, FilterTabs, PageHeader, Rows } from '@/components/dashboard/kit'
import { Button } from '@/components/ui/Button'
import { requireRole } from '@/lib/auth/session'
import { isExpired, QUOTE_SELECT, type CustomerQuote } from '@/lib/dashboard/queries'
import { first } from '@/lib/utils'

export const metadata: Metadata = { title: 'Quotations' }

const TABS: [string, string][] = [['', 'All'], ['pending', 'To answer'], ['accepted', 'Accepted'], ['rejected', 'Not accepted']]

export default async function QuotationsPage({ searchParams }: PageProps<'/dashboard/customer/quotations'>) {
  const { supabase } = await requireRole('customer')
  const wanted = first((await searchParams).status)
  const status = TABS.some(([value]) => value === wanted) ? wanted : ''
  let query = supabase.from('quotations').select(QUOTE_SELECT)
  if (status) query = query.eq('status', status)
  const { data, error } = await query.order('created_at', { ascending: false })
  if (error) throw error
  const quotes = (data as unknown as CustomerQuote[]).filter((quote) => status !== 'pending' || !isExpired(quote))

  return (
    <>
      <PageHeader title="Quotations" description="Prices from providers for the jobs you posted." />
      <FilterTabs base="/dashboard/customer/quotations" current={status} options={TABS} />
      {quotes.length ? (
        <Rows>{quotes.map((quote) => <QuoteCard key={quote.id} quote={quote} showJob />)}</Rows>
      ) : status ? (
        <Empty title="No quotations here">Choose another filter to see the rest.</Empty>
      ) : (
        <Empty title="No quotations yet" action={<Button href="/dashboard/customer/job-requests/new">Post a job</Button>}>
          When you post a job, the prices providers send will be listed here to compare.
        </Empty>
      )}
    </>
  )
}

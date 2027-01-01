import type { Metadata } from 'next'
import { Empty, FilterTabs, PageHeader, Rows } from '@/components/dashboard/kit'
import { ProviderQuoteCard } from '@/components/dashboard/provider/ProviderQuoteCard'
import { Button } from '@/components/ui/Button'
import { requireProvider } from '@/lib/auth/session'
import { PROVIDER_QUOTE_SELECT, type ProviderQuote } from '@/lib/dashboard/queries'
import { first } from '@/lib/utils'

export const metadata: Metadata = { title: 'My quotations' }

const TABS: [string, string][] = [['', 'All'], ['pending', 'Waiting'], ['accepted', 'Accepted'], ['rejected', 'Not accepted'], ['withdrawn', 'Withdrawn']]

export default async function ProviderQuotationsPage({ searchParams }: PageProps<'/dashboard/provider/quotations'>) {
  const { supabase, provider } = await requireProvider()
  const wanted = first((await searchParams).status)
  const status = TABS.some(([value]) => value === wanted) ? wanted : ''
  let query = supabase.from('quotations').select(PROVIDER_QUOTE_SELECT).eq('provider_id', provider.id)
  if (status) query = query.eq('status', status)
  const { data, error } = await query.order('created_at', { ascending: false })
  if (error) throw error
  const quotes = data as unknown as ProviderQuote[]

  return (
    <>
      <PageHeader title="My quotations" />
      <FilterTabs base="/dashboard/provider/quotations" current={status} options={TABS} />
      {quotes.length ? (
        <Rows>{quotes.map((quote) => <ProviderQuoteCard key={quote.id} quote={quote} />)}</Rows>
      ) : status ? (
        <Empty title="No quotations here">Choose another filter to see the rest.</Empty>
      ) : (
        <Empty title="You haven't sent a quotation yet" action={<Button href="/dashboard/provider/job-requests">Find jobs</Button>}>
          Open a job in your trade and send the customer your price.
        </Empty>
      )}
    </>
  )
}

import type { Metadata } from 'next'
import { Bars, countByMonth, Figures } from '@/components/dashboard/Figures'
import { PageHeader, Section } from '@/components/dashboard/kit'
import { requireProvider } from '@/lib/auth/session'
import { formatCurrency } from '@/lib/utils'

export const metadata: Metadata = { title: 'Results' }

export default async function ResultsPage() {
  const { supabase, provider } = await requireProvider()
  const [listings, enquiries, quotes] = await Promise.all([
    supabase.from('service_listings').select('id, title, view_count, enquiry_count').eq('provider_id', provider.id).order('view_count', { ascending: false }),
    supabase.from('enquiries').select('created_at').eq('provider_id', provider.id),
    supabase.from('quotations').select('status, amount').eq('provider_id', provider.id),
  ])
  const error = listings.error ?? enquiries.error ?? quotes.error
  if (error) throw error
  const won = quotes.data!.filter((quote) => quote.status === 'accepted')

  return (
    <>
      <PageHeader title="Results" />
      <Figures
        items={[
          ['Views of your page', provider.profile_views],
          ['Enquiries', enquiries.data!.length],
          ['Quotations won', `${won.length} of ${quotes.data!.length}`],
          ['Value of jobs won', formatCurrency(won.reduce((sum, quote) => sum + Number(quote.amount), 0))],
        ]}
      />
      <Section title="Enquiries each month"><Bars rows={countByMonth(enquiries.data!.map((enquiry) => enquiry.created_at))} /></Section>
      {listings.data!.length > 0 && (
        <Section title="Your services">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="text-sm text-secondary-500">
                <tr className="border-b border-secondary-200"><th className="py-2 pr-4 font-medium">Service</th><th className="py-2 pr-4 text-right font-medium">Views</th><th className="py-2 text-right font-medium">Enquiries</th></tr>
              </thead>
              <tbody>
                {listings.data!.map((listing) => (
                  <tr key={listing.id} className="border-b border-secondary-200">
                    <td className="py-3 pr-4 text-secondary-900">{listing.title}</td>
                    <td className="py-3 pr-4 text-right tabular-nums">{listing.view_count}</td>
                    <td className="py-3 text-right tabular-nums">{listing.enquiry_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}
    </>
  )
}

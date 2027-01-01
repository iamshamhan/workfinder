import type { Metadata } from 'next'
import Link from 'next/link'
import { closeEnquiry } from '@/app/dashboard/customer/actions'
import { ActionForm } from '@/components/dashboard/ActionForm'
import { MessageButton } from '@/components/dashboard/MessageButton'
import { Empty, PageHeader, Row, Rows, Status } from '@/components/dashboard/kit'
import { Button } from '@/components/ui/Button'
import { requireRole } from '@/lib/auth/session'
import { CONTACT_LABELS } from '@/lib/labels'
import { formatDate } from '@/lib/utils'
import type { Enquiry } from '@/types'

export const metadata: Metadata = { title: 'Enquiries' }

type SentEnquiry = Enquiry & {
  provider: { id: string; user_id: string; business_name: string } | null
  listing: { id: string; title: string } | null
}

export default async function EnquiriesPage() {
  const { supabase, user } = await requireRole('customer')
  const { data, error } = await supabase
    .from('enquiries')
    .select('*, provider:provider_profiles (id, user_id, business_name), listing:service_listings (id, title)')
    .eq('customer_id', user.id)
    .order('created_at', { ascending: false })
  if (error) throw error
  const enquiries = data as unknown as SentEnquiry[]

  return (
    <>
      <PageHeader title="Enquiries" description="Questions you sent to providers from their pages." />
      {enquiries.length === 0 ? (
        <Empty title="You haven't sent an enquiry yet" action={<Button href="/browse">Browse services</Button>}>
          Open a service or a provider and choose &quot;Send an enquiry&quot; to ask about price, dates or anything else.
        </Empty>
      ) : (
        <Rows>
          {enquiries.map((enquiry) => (
            <Row key={enquiry.id}>
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-semibold text-secondary-900">{enquiry.subject}</h2>
                <Status value={enquiry.status} />
              </div>
              <p className="mt-1 text-sm text-secondary-600">
                To{' '}
                {enquiry.provider ? (
                  <Link href={`/providers/${enquiry.provider.id}`} className="font-medium text-primary-700 underline underline-offset-4">{enquiry.provider.business_name}</Link>
                ) : 'a provider who is no longer on WorkFind'}
                {' '}on {formatDate(enquiry.created_at)}. You asked for a reply by {CONTACT_LABELS[enquiry.contact_method].toLowerCase().replace('whatsapp', 'WhatsApp').replace('workfind', 'WorkFind')}.
              </p>
              <p className="mt-3 max-w-prose whitespace-pre-line text-secondary-800">{enquiry.message}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {enquiry.provider && <MessageButton userId={enquiry.provider.user_id} listingId={enquiry.listing?.id} />}
                {enquiry.status !== 'closed' && (
                  <ActionForm action={closeEnquiry} submit="Close" submitProps={{ variant: 'ghost', size: 'sm' }} confirm="Close this enquiry? Do this when you no longer need an answer.">
                    <input type="hidden" name="id" value={enquiry.id} />
                  </ActionForm>
                )}
              </div>
            </Row>
          ))}
        </Rows>
      )}
    </>
  )
}

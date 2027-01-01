import type { Metadata } from 'next'
import { Mail, MessageCircle, Phone } from 'lucide-react'
import { closeEnquiry, markReplied, replyToEnquiry } from '@/app/dashboard/provider/actions'
import { ActionForm } from '@/components/dashboard/ActionForm'
import { Empty, FilterTabs, PageHeader, Row, Rows, Status } from '@/components/dashboard/kit'
import { requireProvider } from '@/lib/auth/session'
import { CONTACT_LABELS, whatsappLink } from '@/lib/labels'
import { first, formatDate } from '@/lib/utils'
import type { Enquiry, Profile } from '@/types'

export const metadata: Metadata = { title: 'Enquiries' }

const TABS: [string, string][] = [['', 'All'], ['waiting', 'To answer'], ['replied', 'Replied'], ['closed', 'Closed']]
const contactClass = 'inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-secondary-700 hover:bg-secondary-100'

type ReceivedEnquiry = Enquiry & {
  customer: Pick<Profile, 'user_id' | 'full_name' | 'phone' | 'whatsapp' | 'email'> | null
  listing: { id: string; title: string } | null
}

export default async function ProviderEnquiriesPage({ searchParams }: PageProps<'/dashboard/provider/enquiries'>) {
  const { supabase, provider } = await requireProvider()
  const wanted = first((await searchParams).status)
  const status = TABS.some(([value]) => value === wanted) ? wanted : ''
  let query = supabase
    .from('enquiries')
    .select('*, customer:profiles!enquiries_customer_id_fkey (user_id, full_name, phone, whatsapp, email), listing:service_listings (id, title)')
    .eq('provider_id', provider.id)
  if (status) query = query.in('status', status === 'waiting' ? ['new', 'read'] : [status])
  const { data, error } = await query.order('created_at', { ascending: false }).limit(200)
  if (error) throw error
  const enquiries = data as unknown as ReceivedEnquiry[]

  return (
    <>
      <PageHeader title="Enquiries" description="Questions customers sent from your page and your services." />
      <FilterTabs base="/dashboard/provider/enquiries" current={status} options={TABS} />
      {enquiries.length === 0 ? (
        <Empty title={status ? 'No enquiries here' : 'No enquiries yet'}>
          {status ? 'Choose another filter to see the rest.' : 'When a customer writes to you from your page, the question will be here and you will get a notification.'}
        </Empty>
      ) : (
        <Rows>
          {enquiries.map((enquiry) => {
            const { customer } = enquiry
            const waiting = ['new', 'read'].includes(enquiry.status)
            const whatsapp = whatsappLink(customer?.whatsapp || customer?.phone)
            return (
              <Row key={enquiry.id}>
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-semibold text-secondary-900">{enquiry.subject}</h2>
                  <Status value={enquiry.status} />
                </div>
                <p className="mt-1 text-sm text-secondary-600">
                  From {customer?.full_name ?? 'a customer'} on {formatDate(enquiry.created_at)}
                  {enquiry.listing && <>, about {enquiry.listing.title}</>}. Prefers: {CONTACT_LABELS[enquiry.contact_method]}.
                </p>
                <p className="mt-3 max-w-prose whitespace-pre-line text-secondary-800">{enquiry.message}</p>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {customer && (
                    <ActionForm action={replyToEnquiry} submit={waiting ? 'Reply' : 'Message'} submitProps={{ size: 'sm', variant: waiting ? 'primary' : 'outline' }}>
                      <input type="hidden" name="id" value={enquiry.id} />
                      <input type="hidden" name="user_id" value={customer.user_id} />
                      {enquiry.listing && <input type="hidden" name="listing_id" value={enquiry.listing.id} />}
                    </ActionForm>
                  )}
                  {customer?.phone && <a href={`tel:${customer.phone.replace(/[^\d+]/g, '')}`} className={contactClass}><Phone className="h-4 w-4" aria-hidden="true" />Call</a>}
                  {whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={contactClass}><MessageCircle className="h-4 w-4" aria-hidden="true" />WhatsApp</a>}
                  {customer?.email && <a href={`mailto:${customer.email}?subject=${encodeURIComponent(enquiry.subject)}`} className={contactClass}><Mail className="h-4 w-4" aria-hidden="true" />Email</a>}
                  {waiting && (
                    <ActionForm action={markReplied} submit="Mark as replied" submitProps={{ size: 'sm', variant: 'ghost' }}>
                      <input type="hidden" name="id" value={enquiry.id} />
                    </ActionForm>
                  )}
                  {enquiry.status !== 'closed' && (
                    <ActionForm action={closeEnquiry} submit="Close" submitProps={{ size: 'sm', variant: 'ghost' }}>
                      <input type="hidden" name="id" value={enquiry.id} />
                    </ActionForm>
                  )}
                </div>
              </Row>
            )
          })}
        </Rows>
      )}
    </>
  )
}

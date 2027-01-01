import Link from 'next/link'
import { withdrawQuote } from '@/app/dashboard/provider/actions'
import { ActionForm } from '@/components/dashboard/ActionForm'
import { MessageButton } from '@/components/dashboard/MessageButton'
import { Row, Status } from '@/components/dashboard/kit'
import { isExpired, type ProviderQuote } from '@/lib/dashboard/queries'
import { placeName } from '@/lib/labels'
import { formatCurrency, formatDate } from '@/lib/utils'

export function ProviderQuoteCard({ quote }: { quote: ProviderQuote }) {
  const { job } = quote
  return (
    <Row>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          {job ? (
            <Link href={`/dashboard/provider/job-requests/${job.id}`} className="font-semibold text-secondary-900 hover:underline">{job.title}</Link>
          ) : <p className="font-semibold text-secondary-900">This job was removed</p>}
          {job && <p className="text-secondary-600">{[job.customer?.full_name, placeName(job.city, job.district)].filter(Boolean).join(', ')}</p>}
        </div>
        <div className="flex flex-col items-start gap-1.5 sm:items-end">
          <p className="text-xl font-semibold tabular-nums text-secondary-900">{formatCurrency(Number(quote.amount))}</p>
          <Status value={isExpired(quote) ? 'expired' : quote.status} />
        </div>
      </div>
      <p className="mt-2 text-sm text-secondary-500">
        Sent {formatDate(quote.created_at)}.{quote.valid_until && ` Good until ${formatDate(quote.valid_until)}.`}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {job?.customer && <MessageButton userId={job.customer.user_id} jobId={job.id} />}
        {quote.status === 'pending' && (
          <ActionForm action={withdrawQuote} submit="Withdraw" submitProps={{ variant: 'ghost', size: 'sm' }} confirm="Withdraw this quotation? You can't send another one for the same job.">
            <input type="hidden" name="id" value={quote.id} />
          </ActionForm>
        )}
      </div>
    </Row>
  )
}

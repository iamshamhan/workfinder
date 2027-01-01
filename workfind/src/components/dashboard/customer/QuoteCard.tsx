import Link from 'next/link'
import { BadgeCheck } from 'lucide-react'
import { acceptQuote, rejectQuote } from '@/app/dashboard/customer/actions'
import { ActionForm } from '@/components/dashboard/ActionForm'
import { MessageButton } from '@/components/dashboard/MessageButton'
import { Row, Status } from '@/components/dashboard/kit'
import { Rating } from '@/components/marketplace/Rating'
import { Avatar } from '@/components/ui/Avatar'
import { isExpired, type CustomerQuote } from '@/lib/dashboard/queries'
import { formatCurrency, formatDate } from '@/lib/utils'

/** One quotation, with the customer's answers while it is still open. */
export function QuoteCard({ quote, showJob }: { quote: CustomerQuote; showJob?: boolean }) {
  const { provider } = quote
  const expired = isExpired(quote)
  const name = provider?.business_name ?? 'This provider'
  return (
    <Row>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 gap-3">
          <Avatar src={provider?.business_logo_url} fallback={provider?.business_name ?? '?'} size="lg" shape="square" />
          <div className="min-w-0">
            {provider ? (
              <Link href={`/providers/${provider.id}`} className="font-semibold text-secondary-900 hover:underline">
                {provider.business_name}
                {provider.verification_status === 'verified' && (
                  <BadgeCheck className="ml-1 inline h-4 w-4 align-[-2px] text-primary-600" aria-label="Verified" />
                )}
              </Link>
            ) : (
              <p className="font-semibold text-secondary-900">No longer on WorkFind</p>
            )}
            {provider && <div><Rating value={provider.rating} count={provider.review_count} /></div>}
          </div>
        </div>
        <div className="flex flex-col items-start gap-1.5 sm:items-end">
          <p className="text-2xl font-semibold tabular-nums text-secondary-900">{formatCurrency(Number(quote.amount))}</p>
          <Status value={expired ? 'expired' : quote.status} />
        </div>
      </div>

      {showJob && (
        <p className="mt-3 text-secondary-600">
          For <Link href={`/dashboard/customer/job-requests/${quote.job.id}`} className="font-medium text-primary-700 underline underline-offset-4">{quote.job.title}</Link>
        </p>
      )}
      <p className="mt-3 max-w-prose whitespace-pre-line text-secondary-800">{quote.description}</p>
      <p className="mt-2 text-sm text-secondary-500">
        {[
          quote.estimated_duration && `Takes ${quote.estimated_duration}`,
          quote.valid_until && `${expired ? 'Ended' : 'Good until'} ${formatDate(quote.valid_until)}`,
          `Sent ${formatDate(quote.created_at)}`,
        ].filter(Boolean).join('. ')}.
      </p>

      {provider && (
        <div className="mt-4 flex flex-wrap gap-2">
          {quote.status === 'pending' && !expired && (
            <>
              <ActionForm
                action={acceptQuote}
                submit="Accept"
                submitProps={{ size: 'sm' }}
                confirm={`Hire ${name} for ${formatCurrency(Number(quote.amount))}? Your other quotations for this job will be turned down.`}
              >
                <input type="hidden" name="id" value={quote.id} />
              </ActionForm>
              <ActionForm action={rejectQuote} submit="Decline" submitProps={{ size: 'sm', variant: 'ghost' }} confirm={`Decline the quotation from ${name}?`}>
                <input type="hidden" name="id" value={quote.id} />
              </ActionForm>
            </>
          )}
          <MessageButton userId={provider.user_id} jobId={quote.job_request_id} />
        </div>
      )}
    </Row>
  )
}

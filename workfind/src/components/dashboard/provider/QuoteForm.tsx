import { saveQuote } from '@/app/dashboard/provider/actions'
import { ActionForm } from '@/components/dashboard/ActionForm'
import { Input, Textarea } from '@/components/ui/Input'
import { today } from '@/lib/labels'
import type { Quotation } from '@/types'

const dateInSriLanka = (date: string) => new Date(date).toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' })

export function QuoteForm({ jobId, quote }: { jobId: string; quote?: Quotation }) {
  return (
    <ActionForm action={saveQuote} submit={quote ? 'Save changes' : 'Send quotation'} className="max-w-xl">
      <input type="hidden" name="job_request_id" value={jobId} />
      <Input name="amount" label="Your price in rupees" type="number" inputMode="numeric" min={1} step="any" required defaultValue={quote?.amount} />
      <Textarea
        name="description" label="What does the price cover?" required minLength={10} maxLength={3000} rows={5}
        placeholder="Materials, labour, anything that would cost extra, and when you can come" defaultValue={quote?.description}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <Input name="estimated_duration" label="How long it takes (optional)" maxLength={100} placeholder="2 hours" defaultValue={quote?.estimated_duration ?? ''} />
        <Input name="valid_until" label="Price is good until (optional)" type="date" min={today()} defaultValue={quote?.valid_until ? dateInSriLanka(quote.valid_until) : ''} />
      </div>
    </ActionForm>
  )
}

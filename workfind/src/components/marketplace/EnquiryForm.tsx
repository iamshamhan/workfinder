'use client'

import { useState, type FormEvent } from 'react'
import { usePathname } from 'next/navigation'
import { useAuth } from '@/lib/auth/context'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'

export function EnquiryForm({
  providerId,
  providerName,
  listing,
}: {
  providerId: string
  providerName: string
  listing?: { id: string; title: string }
}) {
  const { user } = useAuth()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState('')

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    setError('')
    setState('sending')
    try {
      const response = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, provider_id: providerId, listing_id: listing?.id }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(body.error || 'Your enquiry was not sent. Try again in a moment.')
      setState('sent')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Your enquiry was not sent. Try again in a moment.')
      setState('idle')
    }
  }

  return (
    <>
      <Button
        variant="secondary"
        size="lg"
        fullWidth
        onClick={() => {
          setState('idle')
          setOpen(true)
        }}
      >
        Send an enquiry
      </Button>
      <Modal isOpen={open} onClose={() => setOpen(false)} title={`Write to ${providerName}`} size="lg">
        {!user ? (
          <div>
            <p className="text-secondary-700">Log in first, so {providerName} can reply to you and you can find the reply later.</p>
            <div className="mt-5 flex gap-3">
              <Button href={`/auth/login?redirect=${encodeURIComponent(pathname)}`}>Log in</Button>
              <Button href="/auth/register" variant="outline">Sign up</Button>
            </div>
          </div>
        ) : state === 'sent' ? (
          <div role="status">
            <p className="text-lg font-semibold text-secondary-900">Enquiry sent</p>
            <p className="mt-1 text-secondary-600">Replies will appear under Enquiries in your dashboard.</p>
            <Button href="/dashboard/customer/enquiries" className="mt-5">See my enquiries</Button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            <Input name="subject" label="Subject" required maxLength={150} defaultValue={listing?.title} />
            <Textarea name="message" label="What do you need?" required minLength={10} maxLength={3000} rows={5} placeholder="The work, the address area and when you need it" />
            <Select
              name="contact_method"
              label="Reply to me by"
              defaultValue="in_app"
              options={[
                { value: 'in_app', label: 'Message on WorkFind' },
                { value: 'call', label: 'Phone call' },
                { value: 'whatsapp', label: 'WhatsApp' },
                { value: 'email', label: 'Email' },
              ]}
            />
            {error && <p role="alert" className="text-error-700">{error}</p>}
            <Button type="submit" size="lg" isLoading={state === 'sending'}>Send enquiry</Button>
          </form>
        )}
      </Modal>
    </>
  )
}

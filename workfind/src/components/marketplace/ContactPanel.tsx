import { Mail, MessageCircle, Phone } from 'lucide-react'
import type { ProviderProfile } from '@/types'
import { whatsappLink } from '@/lib/labels'
import { EnquiryForm } from './EnquiryForm'

const actionClass = 'flex min-h-12 items-center justify-center gap-2 rounded-lg px-4 font-semibold transition-colors'

export function ContactPanel({ provider, listing }: { provider: ProviderProfile; listing?: { id: string; title: string } }) {
  const whatsapp = whatsappLink(
    provider.whatsapp || provider.phone,
    listing ? `Hello, I found "${listing.title}" on WorkFind.` : 'Hello, I found you on WorkFind.'
  )

  return (
    <div className="space-y-2">
      {provider.phone && (
        <a href={`tel:${provider.phone.replace(/[^\d+]/g, '')}`} className={`${actionClass} bg-primary-600 text-white hover:bg-primary-700`}>
          <Phone className="h-5 w-5" aria-hidden="true" />
          Call {provider.phone}
        </a>
      )}
      {whatsapp && (
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={`${actionClass} border border-secondary-300 text-secondary-900 hover:bg-secondary-50`}>
          <MessageCircle className="h-5 w-5" aria-hidden="true" />
          WhatsApp
        </a>
      )}
      {provider.email && (
        <a href={`mailto:${provider.email}`} className={`${actionClass} border border-secondary-300 text-secondary-900 hover:bg-secondary-50`}>
          <Mail className="h-5 w-5" aria-hidden="true" />
          Email
        </a>
      )}
      <EnquiryForm providerId={provider.id} providerName={provider.business_name} listing={listing} />
    </div>
  )
}

import type { Metadata } from 'next'
import { PublicPage } from '@/components/layout/PublicPage'
import { Button } from '@/components/ui/Button'

export const metadata: Metadata = {
  title: 'How It Works',
  description: 'Search, compare and contact service providers on WorkFind.',
}

const steps = [
  {
    title: 'Search for a service',
    description:
      'Enter the work you need, choose a category and select a district. Results stay in the page address, so you can share a filtered search.',
  },
  {
    title: 'Compare available professionals',
    description:
      'Open profiles and listings to review location, ratings, prices, portfolio photos and verification status before you decide.',
  },
  {
    title: 'Contact and hire the right person',
    description:
      'Call, message on WhatsApp, send an enquiry or request a quotation using the details published on the provider profile.',
  },
]

export default function HowItWorksPage() {
  return (
    <PublicPage
      title="How WorkFind works"
      description="Find a professional in three steps."
    >
      <ol className="grid gap-6">
        {steps.map((step, index) => (
          <li key={step.title} className="border-t border-secondary-200 pt-6">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center text-primary-600">
                <span className="font-sign text-4xl" aria-hidden="true">{index + 1}</span>
              </div>
              <div>
                <h2 className="text-xl font-semibold text-secondary-900">{step.title}</h2>
                <p className="mt-2 leading-relaxed text-secondary-600">{step.description}</p>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Button href="/browse">Browse services</Button>
        <Button href="/auth/register?role=provider" variant="secondary">
          Offer your services
        </Button>
      </div>
    </PublicPage>
  )
}

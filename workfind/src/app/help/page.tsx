import type { Metadata } from 'next'
import { PublicPage } from '@/components/layout/PublicPage'

export const metadata: Metadata = {
  title: 'Help and FAQ',
  description: 'Answers to common questions about finding and advertising services on WorkFind.',
}

const faqs = [
  {
    question: 'How do I find a service provider?',
    answer:
      'Use the search on the homepage or open Browse services. You can filter by category, district, price, rating, verification and how the service is delivered.',
  },
  {
    question: 'How do I contact a provider?',
    answer:
      'Open a service or a provider profile. You can call, use WhatsApp, email, or send an enquiry from your WorkFind account.',
  },
  {
    question: 'How do I advertise a service?',
    answer:
      'Sign up and choose “I offer services”. After your profile is created you can add listings, prices, coverage areas and portfolio photos.',
  },
  {
    question: 'Can I register as an administrator?',
    answer:
      'No. Registration offers customer and service provider roles only. Administrator access is assigned separately.',
  },
  {
    question: 'Which currency and locations are supported?',
    answer:
      'Prices are shown in Sri Lankan rupees. All 25 districts are covered.',
  },
]

export default function HelpPage() {
  return (
    <PublicPage
      title="Help"
      description="Short answers for customers and service providers using WorkFind."
    >
      <div className="divide-y divide-secondary-200 border-y border-secondary-200">
        {faqs.map((item) => (
          <details key={item.question} className="py-4">
            <summary className="cursor-pointer text-lg font-semibold text-secondary-900">{item.question}</summary>
            <p className="mt-3 leading-relaxed text-secondary-600">{item.answer}</p>
          </details>
        ))}
      </div>
    </PublicPage>
  )
}

'use client'

import { useState } from 'react'
import { Star } from 'lucide-react'
import { addReview } from '@/app/dashboard/customer/actions'
import { ActionForm } from '@/components/dashboard/ActionForm'
import { Input, Textarea } from '@/components/ui/Input'
import { cn } from '@/lib/utils'

const WORDS = ['Poor', 'Not great', 'Okay', 'Good', 'Excellent']

export function ReviewForm({ jobId, providerId, providerName }: { jobId: string; providerId: string; providerName: string }) {
  const [rating, setRating] = useState(0)
  return (
    <ActionForm action={addReview} submit="Send review" className="max-w-xl">
      <input type="hidden" name="job_request_id" value={jobId} />
      <input type="hidden" name="provider_id" value={providerId} />
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-secondary-700">How was {providerName}?</legend>
        <div className="flex items-center gap-1">
          {WORDS.map((word, index) => (
            <label key={word} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg has-focus-visible:ring-2 has-focus-visible:ring-primary-500">
              <input type="radio" name="rating" value={index + 1} required onChange={() => setRating(index + 1)} className="sr-only" />
              <Star className={cn('h-8 w-8', index < rating ? 'fill-accent-500 text-accent-500' : 'text-secondary-400')} aria-hidden="true" />
              <span className="sr-only">{index + 1} out of 5, {word}</span>
            </label>
          ))}
          <span className="ml-2 font-medium text-secondary-700" aria-hidden="true">{WORDS[rating - 1]}</span>
        </div>
      </fieldset>
      <Input id={`title-${jobId}`} name="title" label="Headline (optional)" maxLength={120} placeholder="On time and tidy" />
      <Textarea id={`content-${jobId}`} name="content" label="What should other people know?" required minLength={10} maxLength={2000} rows={4} />
      <p className="text-sm text-secondary-500">We read every review before it is published.</p>
    </ActionForm>
  )
}

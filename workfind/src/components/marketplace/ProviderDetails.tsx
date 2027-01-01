import type { ProviderAvailability, Review } from '@/types'
import { formatDate } from '@/lib/utils'
import { Stars } from './Rating'

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const

export function OpeningHours({ availability }: { availability: ProviderAvailability | null }) {
  return (
    <dl className="divide-y divide-secondary-200">
      {DAYS.map((day) => {
        const hours = availability?.[day]
        return (
          <div key={day} className="flex justify-between py-2">
            <dt className="capitalize text-secondary-700">{day}</dt>
            <dd className="tabular-nums text-secondary-900">
              {hours?.is_available ? `${hours.start_time} to ${hours.end_time}` : 'Closed'}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

export function ReviewList({ reviews }: { reviews: Review[] }) {
  if (reviews.length === 0) {
    return <p className="mt-3 text-secondary-600">No reviews yet. Customers can leave one after a job is finished.</p>
  }
  return (
    <ul className="mt-2 divide-y divide-secondary-200">
      {reviews.map((review) => (
        <li key={review.id} className="py-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Stars value={review.rating} />
            <time dateTime={review.created_at} className="text-sm text-secondary-500">{formatDate(review.created_at)}</time>
            {review.is_verified_purchase && <span className="text-sm text-primary-700">Hired through WorkFind</span>}
          </div>
          {review.title && <h3 className="mt-2 font-semibold text-secondary-900">{review.title}</h3>}
          <p className="mt-1 max-w-prose whitespace-pre-line text-secondary-700">{review.content}</p>
        </li>
      ))}
    </ul>
  )
}

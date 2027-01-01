import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Rating({ value, count, className }: { value: number; count: number; className?: string }) {
  if (!count) return <span className={cn('text-sm text-secondary-500', className)}>No reviews yet</span>
  return (
    <span className={cn('inline-flex items-center gap-1 text-sm text-secondary-600', className)}>
      <Star className="h-4 w-4 fill-accent-500 text-accent-500" aria-hidden="true" />
      <span className="visually-hidden">Rated</span>
      <span className="font-semibold text-secondary-900">{Number(value).toFixed(1)}</span>
      <span>
        ({count}
        <span className="visually-hidden"> reviews</span>)
      </span>
    </span>
  )
}

export function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star key={star} className={cn('h-4 w-4', star <= value ? 'fill-accent-500 text-accent-500' : 'text-secondary-300')} aria-hidden="true" />
      ))}
    </span>
  )
}

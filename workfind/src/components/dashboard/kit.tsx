import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { Badge, type BadgeProps } from '@/components/ui/Badge'
import { cn } from '@/lib/utils'

export function PageHeader({
  title,
  description,
  action,
  back,
}: {
  title: string
  description?: ReactNode
  action?: ReactNode
  back?: { href: string; label: string }
}) {
  return (
    <header className="mb-8">
      {back && (
        <Link href={back.href} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-secondary-600 hover:text-secondary-900">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-sign break-words text-4xl text-secondary-900 md:text-5xl">{title}</h1>
          {description && <p className="mt-3 max-w-prose text-secondary-600">{description}</p>}
        </div>
        {action}
      </div>
    </header>
  )
}

export function Section({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('mt-10 first:mt-0', className)}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-xl font-semibold text-secondary-900">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

/** One bordered list; each child is a row. */
export function Rows({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-secondary-200 rounded-xl border border-secondary-200">{children}</ul>
}

export function Row({ children, className }: { children: ReactNode; className?: string }) {
  return <li className={cn('p-4 sm:p-5', className)}>{children}</li>
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-xl bg-secondary-100 px-6 py-10 sm:px-8">
      <p className="text-lg font-semibold text-secondary-900">{title}</p>
      {children && <p className="mt-1 max-w-prose text-secondary-600">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
      {items.filter(([, value]) => value).map(([label, value]) => (
        <div key={label}>
          <dt className="text-sm text-secondary-500">{label}</dt>
          <dd className="mt-0.5 break-words font-medium text-secondary-900">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Filter links that live in the address, so they survive a reload and the back button. */
export function FilterTabs({ base, name = 'status', current, options }: { base: string; name?: string; current: string; options: [string, string][] }) {
  return (
    <nav aria-label="Filter" className="mb-5 flex flex-wrap gap-2">
      {options.map(([value, label]) => (
        <Link
          key={value}
          href={value ? `${base}?${name}=${value}` : base}
          aria-current={current === value ? 'true' : undefined}
          className={cn(
            'rounded-full border px-3.5 py-1.5 text-sm font-medium',
            current === value
              ? 'border-secondary-900 bg-secondary-900 text-white'
              : 'border-secondary-300 text-secondary-700 hover:border-secondary-500'
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  )
}

const STATUS: Record<string, [string, BadgeProps['variant']]> = {
  // Jobs
  open: ['Open', 'primary'],
  receiving_offers: ['Getting quotes', 'primary'],
  in_progress: ['In progress', 'warning'],
  completed: ['Done', 'success'],
  cancelled: ['Cancelled', 'default'],
  // Quotations
  accepted: ['Accepted', 'success'],
  withdrawn: ['Withdrawn', 'default'],
  expired: ['Expired', 'default'],
  // Enquiries
  new: ['New', 'primary'],
  read: ['Read', 'default'],
  replied: ['Replied', 'success'],
  closed: ['Closed', 'default'],
  // Listings
  draft: ['Draft', 'default'],
  pending_approval: ['Waiting for approval', 'warning'],
  published: ['Published', 'success'],
  suspended: ['Suspended', 'error'],
  archived: ['Hidden', 'default'],
  // Reviews and reports
  hidden: ['Hidden', 'default'],
  flagged: ['Flagged', 'error'],
  under_review: ['Under review', 'warning'],
  resolved: ['Resolved', 'success'],
  dismissed: ['Dismissed', 'default'],
  // People and providers
  active: ['Active', 'success'],
  banned: ['Banned', 'error'],
  pending_verification: ['Waiting to verify', 'warning'],
  verified: ['Verified', 'success'],
  unverified: ['Not verified', 'default'],
  // Shared
  pending: ['Waiting', 'warning'],
  rejected: ['Not accepted', 'default'],
}

export function Status({ value }: { value: string }) {
  const [label, variant] = STATUS[value] ?? [value, 'default']
  return <Badge variant={variant} size="sm" className="shrink-0">{label}</Badge>
}

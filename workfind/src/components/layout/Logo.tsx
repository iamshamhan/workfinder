import Link from 'next/link'
import { cn } from '@/lib/utils'

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn('inline-flex items-center gap-2 text-secondary-900', className)} aria-label="WorkFind home">
      <svg className="h-8 w-8" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect width="32" height="32" rx="6" fill="#f8b91f" />
        <path d="M6 10l4.5 12L16 12l5.5 10L26 10" stroke="#14211f" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="font-sign text-[1.7rem]">WorkFind</span>
    </Link>
  )
}

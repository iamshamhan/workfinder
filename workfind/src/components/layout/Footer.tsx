import Link from 'next/link'
import { Logo } from './Logo'

const columns = [
  {
    title: 'Find help',
    links: [
      { name: 'Browse services', href: '/browse' },
      { name: 'All categories', href: '/categories' },
      { name: 'Districts', href: '/locations' },
      { name: 'Post a job', href: '/dashboard/customer/job-requests/new' },
    ],
  },
  {
    title: 'Offer services',
    links: [
      { name: 'Join as a provider', href: '/auth/register?role=provider' },
      { name: 'Provider dashboard', href: '/dashboard/provider' },
    ],
  },
  {
    title: 'WorkFind',
    links: [
      { name: 'About us', href: '/about' },
      { name: 'How it works', href: '/how-it-works' },
      { name: 'Help and FAQ', href: '/help' },
      { name: 'Contact us', href: '/contact' },
    ],
  },
]

export function Footer() {
  return (
    <footer className="bg-secondary-900 text-secondary-200">
      <div className="container py-12">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <Logo className="text-white" />
            <p className="mt-4 max-w-xs text-secondary-300">Local services across Sri Lanka, with prices in rupees.</p>
            <a href="mailto:support@workfind.lk" className="mt-4 inline-block font-medium text-white underline underline-offset-4">
              support@workfind.lk
            </a>
          </div>
          {columns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h2 className="font-semibold text-white">{column.title}</h2>
              <ul className="mt-3 space-y-1">
                {column.links.map((link) => (
                  <li key={link.name}>
                    <Link href={link.href} className="inline-block py-1 text-secondary-300 hover:text-white hover:underline">
                      {link.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap justify-between gap-x-6 gap-y-2 border-t border-secondary-700 pt-6 text-sm text-secondary-300">
          <p>© {new Date().getFullYear()} WorkFind</p>
          <div className="flex gap-6">
            <Link href="/terms" className="hover:text-white hover:underline">Terms</Link>
            <Link href="/privacy" className="hover:text-white hover:underline">Privacy</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}

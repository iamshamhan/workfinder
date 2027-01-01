'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { LogOut, Menu, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/lib/auth/context'
import NotificationBell from '@/components/messaging/NotificationBell'
import { Logo } from './Logo'

const navigation = [
  { name: 'Browse services', href: '/browse' },
  { name: 'Categories', href: '/categories' },
  { name: 'How it works', href: '/how-it-works' },
]

export function Navbar() {
  const pathname = usePathname()
  const router = useRouter()
  const { user, profile, loading, signOut } = useAuth()
  const [openOn, setOpenOn] = useState<string | null>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  // Tying the open state to the page closes the menu on every navigation.
  const isOpen = openOn === pathname

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpenOn(null)
      toggleRef.current?.focus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [isOpen])

  const dashboard = `/dashboard/${profile?.role ?? 'customer'}`
  const isCurrent = (href: string) => pathname === href || pathname.startsWith(`${href}/`)

  async function logOut() {
    await signOut()
    router.push('/')
    router.refresh()
  }

  return (
    <header className="sticky top-0 z-[var(--z-sticky)] border-b border-secondary-200 bg-white">
      <nav className="container" aria-label="Main">
        <div className="flex h-16 items-center gap-8">
          <Logo />
          <div className="hidden items-center gap-6 md:flex">
            {navigation.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isCurrent(item.href) ? 'page' : undefined}
                className={cn(
                  'border-b-2 py-1 font-medium',
                  isCurrent(item.href)
                    ? 'border-accent-400 text-secondary-900'
                    : 'border-transparent text-secondary-600 hover:text-secondary-900'
                )}
              >
                {item.name}
              </Link>
            ))}
          </div>

          <div className="ml-auto flex items-center gap-2">
            {user && !loading && <NotificationBell userId={user.id} />}
            <div className="hidden items-center gap-2 md:flex">
              {user ? (
                <>
                  <Button href={dashboard} variant="outline" size="sm">Dashboard</Button>
                  <Button onClick={logOut} variant="ghost" size="sm" leftIcon={<LogOut className="h-4 w-4" />}>Log out</Button>
                </>
              ) : (
                <>
                  <Button href="/auth/login" variant="ghost" size="sm">Log in</Button>
                  <Button href="/auth/register" size="sm">Sign up</Button>
                </>
              )}
            </div>
            <button
              ref={toggleRef}
              type="button"
              className="-mr-2 flex h-11 w-11 items-center justify-center rounded-lg text-secondary-800 hover:bg-secondary-100 md:hidden"
              onClick={() => setOpenOn(isOpen ? null : pathname)}
              aria-expanded={isOpen}
              aria-controls="mobile-menu"
              aria-label={isOpen ? 'Close menu' : 'Open menu'}
            >
              {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        <div id="mobile-menu" hidden={!isOpen} className="animate-slide-down border-t border-secondary-200 pb-5 pt-2 md:hidden">
          {navigation.map((item) => (
            <Link key={item.href} href={item.href} className="block border-b border-secondary-100 py-3.5 text-lg font-medium text-secondary-800">
              {item.name}
            </Link>
          ))}
          <div className="mt-5 grid grid-cols-2 gap-3">
            {user ? (
              <>
                <Button href={dashboard}>Dashboard</Button>
                <Button onClick={logOut} variant="outline">Log out</Button>
              </>
            ) : (
              <>
                <Button href="/auth/register">Sign up</Button>
                <Button href="/auth/login" variant="outline">Log in</Button>
              </>
            )}
          </div>
        </div>
      </nav>
    </header>
  )
}

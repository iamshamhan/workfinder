'use client'

import { useEffect, useState, useTransition } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Bookmark } from 'lucide-react'
import { toggleSaved } from '@/app/dashboard/customer/actions'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/lib/auth/context'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'

/** Only customers keep a list, so providers and administrators don't see this. */
export function SaveButton({ providerId }: { providerId: string }) {
  const { user, profile } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()
  const userId = user?.id

  useEffect(() => {
    if (!userId) return
    let active = true
    createClient().from('saved_providers').select('id').eq('customer_id', userId).eq('provider_id', providerId).maybeSingle()
      .then(({ data }) => active && setSaved(!!data))
    return () => { active = false }
  }, [userId, providerId])

  if (profile && profile.role !== 'customer') return null

  function onClick() {
    if (!user) return router.push(`/auth/login?redirect=${encodeURIComponent(pathname)}`)
    startTransition(async () => {
      const result = await toggleSaved(providerId)
      setError(result?.error ?? '')
      if (!result?.error) setSaved(!saved)
    })
  }

  return (
    <div>
      <Button variant="ghost" fullWidth onClick={onClick} disabled={pending} aria-pressed={saved} leftIcon={<Bookmark className={cn('h-5 w-5', saved && 'fill-accent-400')} />}>
        {saved ? 'Saved' : 'Save for later'}
      </Button>
      {error && <p role="alert" className="mt-1 text-sm text-error-700">{error}</p>}
    </div>
  )
}

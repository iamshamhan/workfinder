'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

/** Reloads the page's data when a message arrives or is read. The database only sends people their own. */
export function LiveUpdates() {
  const router = useRouter()
  useEffect(() => {
    const supabase = createClient()
    let timer: ReturnType<typeof setTimeout>
    const channel = supabase
      .channel('my-messages')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => {
        // Reading ten messages sends ten changes; one reload covers them.
        clearTimeout(timer)
        timer = setTimeout(() => router.refresh(), 200)
      })
      .subscribe()
    return () => {
      clearTimeout(timer)
      supabase.removeChannel(channel)
    }
  }, [router])
  return null
}

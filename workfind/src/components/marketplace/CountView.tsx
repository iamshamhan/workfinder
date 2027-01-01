'use client'

import { useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

/** Counts a visit once per tab, so reloading does not add more. */
export function CountView({ type, id }: { type: 'listing' | 'profile'; id: string }) {
  useEffect(() => {
    const key = `seen-${id}`
    try {
      if (sessionStorage.getItem(key)) return
      sessionStorage.setItem(key, '1')
    } catch {
      // Storage is blocked in some private windows; the visit still counts.
    }
    createClient().rpc(type === 'listing' ? 'increment_listing_views' : 'increment_profile_views', type === 'listing' ? { listing_id: id } : { provider_id: id }).then(() => {})
  }, [type, id])
  return null
}

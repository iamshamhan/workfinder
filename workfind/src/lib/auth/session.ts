import 'server-only'
import { cache } from 'react'
import { redirect } from 'next/navigation'
import { ensureProfile } from '@/lib/auth/ensure-profile'
import { createClient } from '@/lib/supabase/server'
import type { Profile, ProviderProfile, UserRole } from '@/types'

/** The signed-in person, or a redirect to the login page. Shared by everything in one request. */
export const requireUser = cache(async () => {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')
  const profile = (await ensureProfile(supabase, user)) as Profile
  return { supabase, user, profile }
})

/** Call this in every dashboard page and action: a layout alone does not protect them. */
export async function requireRole(role: UserRole) {
  const session = await requireUser()
  if (session.profile.role !== role) redirect(`/dashboard/${session.profile.role}`)
  return session
}

/** The signed-in provider with their business, which sign-up creates. */
export const requireProvider = cache(async () => {
  const session = await requireRole('provider')
  const { supabase, user, profile } = session
  const existing = await supabase.from('provider_profiles').select('*').eq('user_id', user.id).maybeSingle()
  if (existing.error) throw existing.error
  if (existing.data) return { ...session, provider: existing.data as ProviderProfile }
  // Someone who became a provider later has no business yet.
  const created = await supabase
    .from('provider_profiles').insert({ user_id: user.id, business_name: profile.full_name || 'My business' }).select('*').single()
  if (created.error) throw created.error
  return { ...session, provider: created.data as ProviderProfile }
})

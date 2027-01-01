import 'server-only'
import type { SupabaseClient, User } from '@supabase/supabase-js'

/**
 * Returns the signed-in user's profile, creating it from their sign-up details
 * the first time. Sign-up metadata is written by the user, so anything other
 * than "provider" becomes a customer.
 */
export async function ensureProfile(supabase: SupabaseClient, user: User) {
  const existing = await supabase.from('profiles').select('*').eq('user_id', user.id).maybeSingle()
  if (existing.error) throw existing.error
  if (existing.data) return existing.data

  const role = user.user_metadata?.role === 'provider' ? 'provider' : 'customer'
  const name = user.user_metadata?.full_name || user.email?.split('@')[0] || 'User'
  const created = await supabase
    .from('profiles')
    .upsert({ user_id: user.id, full_name: name, email: user.email, role, status: 'active' }, { onConflict: 'user_id', ignoreDuplicates: true })
  if (created.error) throw created.error

  if (role === 'provider') {
    const { error } = await supabase
      .from('provider_profiles')
      .upsert(
        { user_id: user.id, business_name: name, languages: ['English'], service_delivery_types: ['customer_location'] },
        { onConflict: 'user_id', ignoreDuplicates: true }
      )
    if (error) throw error
  }

  const { data, error } = await supabase.from('profiles').select('*').eq('user_id', user.id).single()
  if (error) throw error
  return data
}

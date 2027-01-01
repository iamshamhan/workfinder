import { NextResponse } from 'next/server'
import { ensureProfile } from '@/lib/auth/ensure-profile'
import { createClient } from '@/lib/supabase/server'

/** The signed-in user's own profile. */
export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Log in first.' }, { status: 401 })
  try {
    return NextResponse.json({ profile: await ensureProfile(supabase, user) })
  } catch (error) {
    console.error('Could not load profile:', error)
    return NextResponse.json({ error: 'Your profile could not be loaded.' }, { status: 500 })
  }
}

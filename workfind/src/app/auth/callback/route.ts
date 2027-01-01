import { NextResponse, type NextRequest } from 'next/server'
import { ensureProfile } from '@/lib/auth/ensure-profile'
import { safeRedirect } from '@/lib/auth/redirect'
import { createClient } from '@/lib/supabase/server'

/** Where the links in confirmation and password reset emails land. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code')
  const next = safeRedirect(request.nextUrl.searchParams.get('next')) ?? '/'

  if (code) {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      await ensureProfile(supabase, data.user).catch((err) => console.error('Could not create profile:', err))
      return NextResponse.redirect(new URL(next, request.url))
    }
  }
  return NextResponse.redirect(new URL('/auth/login?error=link', request.url))
}

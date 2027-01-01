import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  const { email } = await request.json().catch(() => ({}))
  if (typeof email !== 'string' || !email) {
    return NextResponse.json({ error: 'Enter your email.' }, { status: 400 })
  }
  const supabase = await createClient()
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin}/auth/callback?next=/auth/update-password`,
  })
  if (error) return NextResponse.json({ error: error.message }, { status: error.status || 503 })
  return NextResponse.json({ message: 'Reset link sent' })
}

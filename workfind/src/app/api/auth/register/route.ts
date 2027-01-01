import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { ensureProfile } from '@/lib/auth/ensure-profile'
import { createClient } from '@/lib/supabase/server'

const registerSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z
    .string()
    .min(8, 'Use at least 8 characters in your password.')
    .regex(/[A-Z]/, 'Add a capital letter to your password.')
    .regex(/[a-z]/, 'Add a small letter to your password.')
    .regex(/\d/, 'Add a number to your password.'),
  fullName: z.string().trim().min(2, 'Enter your name.').max(120),
  role: z.enum(['customer', 'provider']),
})

export async function POST(request: NextRequest) {
  const parsed = registerSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
  const { email, password, fullName, role } = parsed.data

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, role },
      emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin}/auth/callback`,
    },
  })
  if (error) return NextResponse.json({ error: error.message }, { status: error.status || 503 })

  // With email confirmation on there is no session yet, and the profile is
  // created when the link in the email is opened.
  if (data.session && data.user) {
    await ensureProfile(supabase, data.user).catch((err) => console.error('Could not create profile:', err))
  }
  return NextResponse.json({ needsConfirmation: !data.session })
}

import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const enquirySchema = z.object({
  provider_id: z.string().uuid(),
  listing_id: z.string().uuid().optional(),
  subject: z.string().trim().min(1, 'Add a subject.').max(150),
  message: z.string().trim().min(10, 'Describe what you need in a little more detail.').max(3000),
  contact_method: z.enum(['call', 'whatsapp', 'email', 'in_app']),
})

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Log in to send an enquiry.' }, { status: 401 })

  const parsed = enquirySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
  }

  const { data, error } = await supabase
    .from('enquiries')
    .insert({ ...parsed.data, customer_id: user.id })
    .select('id')
    .single()

  if (error) {
    console.error('Error creating enquiry:', error)
    return NextResponse.json({ error: 'Your enquiry was not sent. Try again in a moment.' }, { status: 500 })
  }
  return NextResponse.json({ enquiry: data }, { status: 201 })
}

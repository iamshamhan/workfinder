import { redirect } from 'next/navigation'
import { requireUser } from '@/lib/auth/session'

export default async function DashboardPage() {
  const { profile } = await requireUser()
  redirect(`/dashboard/${profile.role}`)
}

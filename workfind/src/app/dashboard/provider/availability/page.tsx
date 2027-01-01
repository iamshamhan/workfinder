import type { Metadata } from 'next'
import { PageHeader } from '@/components/dashboard/kit'
import { HoursForm } from '@/components/dashboard/provider/HoursForm'
import { requireProvider } from '@/lib/auth/session'

export const metadata: Metadata = { title: 'Opening hours' }

export default async function HoursPage() {
  const { provider } = await requireProvider()
  return (
    <>
      <PageHeader title="Opening hours" description="Shown on your page, so customers know when to call." />
      <HoursForm availability={provider.availability} />
    </>
  )
}

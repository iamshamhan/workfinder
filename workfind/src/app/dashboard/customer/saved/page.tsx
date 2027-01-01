import type { Metadata } from 'next'
import { Empty, PageHeader } from '@/components/dashboard/kit'
import { ProviderCard } from '@/components/marketplace/ProviderCard'
import { SaveButton } from '@/components/marketplace/SaveButton'
import { Button } from '@/components/ui/Button'
import { requireRole } from '@/lib/auth/session'
import type { ProviderProfile } from '@/types'

export const metadata: Metadata = { title: 'Saved providers' }

type Saved = { id: string; provider: (ProviderProfile & { category: { name: string; slug: string } | null }) | null }

export default async function SavedPage() {
  const { supabase, user } = await requireRole('customer')
  const { data, error } = await supabase
    .from('saved_providers')
    .select('id, provider:provider_profiles (*, category:categories (name, slug))')
    .eq('customer_id', user.id)
    .order('created_at', { ascending: false })
  if (error) throw error
  const providers = (data as unknown as Saved[]).flatMap((row) => row.provider ?? [])

  return (
    <>
      <PageHeader title="Saved providers" />
      {providers.length === 0 ? (
        <Empty title="Nobody saved yet" action={<Button href="/browse">Browse services</Button>}>
          Choose &quot;Save for later&quot; on a provider&apos;s page to keep them here.
        </Empty>
      ) : (
        <ul className="grid gap-x-4 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">
          {providers.map((provider) => (
            <li key={provider.id}>
              <ProviderCard provider={provider} category={provider.category} />
              <SaveButton providerId={provider.id} />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

import type { Metadata } from 'next'
import { decideProvider } from '@/app/dashboard/admin/actions'
import { ActionForm } from '@/components/dashboard/ActionForm'
import { ListTools, Pager } from '@/components/dashboard/admin/ListTools'
import { Empty, Facts, PageHeader, Row, Rows, Status } from '@/components/dashboard/kit'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { requireRole } from '@/lib/auth/session'
import { like, PAGE_SIZE, readFilters } from '@/lib/dashboard/admin'
import { placeName } from '@/lib/labels'
import { formatDate } from '@/lib/utils'
import type { Profile, ProviderProfile } from '@/types'

export const metadata: Metadata = { title: 'Providers' }

const BASE = '/dashboard/admin/providers'
const TABS: [string, string][] = [['', 'Waiting'], ['verified', 'Verified'], ['unverified', 'Not verified'], ['rejected', 'Not accepted'], ['all', 'All']]
type Provider = ProviderProfile & { category: { name: string } | null; profile: Pick<Profile, 'user_id' | 'full_name' | 'email' | 'status'> | null }

export default async function AdminProvidersPage({ searchParams }: PageProps<'/dashboard/admin/providers'>) {
  const { supabase } = await requireRole('admin')
  const filters = await readFilters(searchParams, TABS)
  let query = supabase
    .from('provider_profiles')
    .select('*, category:categories (name), profile:profiles!provider_profiles_user_id_fkey (user_id, full_name, email, status)')
  if (filters.id) query = query.eq('id', filters.id)
  else {
    if (filters.status !== 'all') query = query.eq('verification_status', filters.status || 'pending')
    if (filters.q) query = query.ilike('business_name', like(filters.q))
  }
  const { data, error } = await query.order('updated_at', { ascending: false }).range(...filters.range)
  if (error) throw error
  const providers = data as unknown as Provider[]

  return (
    <>
      <PageHeader title="Providers" description="Only verified providers can see customers' jobs and send quotations." />
      <ListTools base={BASE} tabs={TABS} filters={filters} search="Search by business name" />
      {providers.length === 0 ? (
        <Empty title={filters.status || filters.q || filters.id ? 'No providers here' : 'No providers are waiting'} />
      ) : (
        <Rows>
          {providers.slice(0, PAGE_SIZE).map((provider) => {
            const decide = (status: string, label: string, props: object, confirm?: string) => (
              <ActionForm action={decideProvider} submit={label} submitProps={{ size: 'sm', ...props }} confirm={confirm}>
                <input type="hidden" name="id" value={provider.id} />
                <input type="hidden" name="status" value={status} />
              </ActionForm>
            )
            return (
              <Row key={provider.id}>
                <div className="flex items-start gap-3">
                  <Avatar src={provider.business_logo_url} fallback={provider.business_name} shape="square" />
                  <div className="min-w-0 flex-1">
                    <h2 className="font-semibold text-secondary-900">{provider.business_name}</h2>
                    <p className="break-words text-secondary-600">{[provider.profile?.full_name, provider.profile?.email].filter(Boolean).join(', ')}</p>
                  </div>
                  <Status value={provider.verification_status === 'pending' ? 'pending_verification' : provider.verification_status} />
                </div>
                {provider.description && <p className="mt-3 max-w-prose whitespace-pre-line text-secondary-800">{provider.description}</p>}
                <div className="mt-4">
                  <Facts
                    items={[
                      ['Trade', provider.category?.name],
                      ['Based in', provider.district && placeName(provider.city, provider.district)],
                      ['Experience', provider.years_experience && `${provider.years_experience} years`],
                      ['Phone', provider.phone],
                      ['Joined', formatDate(provider.created_at)],
                      ['Verified on', provider.verified_at && formatDate(provider.verified_at)],
                    ]}
                  />
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {provider.verification_status !== 'verified' && decide('verified', 'Verify', {})}
                  {provider.verification_status === 'pending' && decide('rejected', "Don't accept", { variant: 'outline' }, `Don't verify ${provider.business_name}? They can change their profile and ask again.`)}
                  {provider.verification_status === 'verified' && decide('unverified', 'Remove verification', { variant: 'outline' }, `Remove verification from ${provider.business_name}? They will no longer see customers' jobs.`)}
                  <Button href={`/providers/${provider.id}`} size="sm" variant="ghost">See their page</Button>
                  {provider.profile && <Button href={`/dashboard/admin/users?id=${provider.profile.user_id}`} size="sm" variant="ghost">Account</Button>}
                </div>
              </Row>
            )
          })}
        </Rows>
      )}
      <Pager base={BASE} filters={filters} loaded={providers.length} />
    </>
  )
}

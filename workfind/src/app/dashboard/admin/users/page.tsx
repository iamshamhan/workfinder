import type { Metadata } from 'next'
import Link from 'next/link'
import { setUserStatus } from '@/app/dashboard/admin/actions'
import { ActionForm } from '@/components/dashboard/ActionForm'
import { ListTools, Pager } from '@/components/dashboard/admin/ListTools'
import { ReasonButton } from '@/components/dashboard/admin/ReasonButton'
import { Empty, PageHeader, Row, Rows, Status } from '@/components/dashboard/kit'
import { requireRole } from '@/lib/auth/session'
import { like, PAGE_SIZE, readFilters } from '@/lib/dashboard/admin'
import { formatDate } from '@/lib/utils'
import type { Profile } from '@/types'

export const metadata: Metadata = { title: 'People' }

const BASE = '/dashboard/admin/users'
const TABS: [string, string][] = [['', 'Everyone'], ['customer', 'Customers'], ['provider', 'Providers'], ['admin', 'Admins'], ['suspended', 'Suspended']]
const ROLES = { customer: 'Customer', provider: 'Provider', admin: 'Admin' }
type Person = Profile & { provider: { id: string; business_name: string } | { id: string; business_name: string }[] | null }

export default async function AdminPeoplePage({ searchParams }: PageProps<'/dashboard/admin/users'>) {
  const { supabase, user } = await requireRole('admin')
  const filters = await readFilters(searchParams, TABS)
  let query = supabase.from('profiles').select('*, provider:provider_profiles!provider_profiles_user_id_fkey (id, business_name)')
  if (filters.id) query = query.eq('user_id', filters.id)
  else {
    if (filters.status === 'suspended') query = query.in('status', ['suspended', 'banned'])
    else if (filters.status) query = query.eq('role', filters.status)
    if (filters.q) query = query.ilike(filters.q.includes('@') ? 'email' : 'full_name', like(filters.q))
  }
  const { data, error } = await query.order('created_at', { ascending: false }).range(...filters.range)
  if (error) throw error
  const people = data as unknown as Person[]

  return (
    <>
      <PageHeader title="People" />
      <ListTools base={BASE} tabs={TABS} filters={filters} search="Search by name or email" />
      {people.length === 0 ? (
        <Empty title="Nobody here">Try another name or filter.</Empty>
      ) : (
        <Rows>
          {people.slice(0, PAGE_SIZE).map((person) => {
            const provider = [person.provider].flat()[0]
            const id = <input type="hidden" name="id" value={person.user_id} />
            return (
              <Row key={person.user_id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                <div className="min-w-0">
                  <h2 className="flex flex-wrap items-center gap-2 font-semibold text-secondary-900">
                    {person.full_name || 'No name'}
                    {person.status !== 'active' && <Status value={person.status} />}
                  </h2>
                  <p className="break-words text-secondary-600">{[person.email, person.phone].filter(Boolean).join(', ')}</p>
                  <p className="text-sm text-secondary-500">
                    {ROLES[person.role]}
                    {provider && <>, <Link href={`/dashboard/admin/providers?id=${provider.id}`} className="text-primary-700 underline underline-offset-4">{provider.business_name}</Link></>}
                    . Joined {formatDate(person.created_at)}.
                  </p>
                </div>
                {person.role !== 'admin' && person.user_id !== user.id && (
                  person.status === 'active' ? (
                    <ReasonButton action={setUserStatus} label="Suspend" title={`Suspend ${person.full_name || 'this person'}`} question="Why is the account being suspended?" hint="They see this. They can log in, but can't post, quote or send messages.">
                      {id}<input type="hidden" name="status" value="suspended" />
                    </ReasonButton>
                  ) : (
                    <ActionForm action={setUserStatus} submit="Make active" submitProps={{ size: 'sm', variant: 'outline' }}>{id}<input type="hidden" name="status" value="active" /></ActionForm>
                  )
                )}
              </Row>
            )
          })}
        </Rows>
      )}
      <Pager base={BASE} filters={filters} loaded={people.length} />
    </>
  )
}

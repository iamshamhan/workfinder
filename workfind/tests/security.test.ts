import { safeRedirect } from '@/lib/auth/redirect'
import { pick } from '@/lib/pick'

describe('safeRedirect', () => {
  it('keeps paths on this site', () => {
    expect(safeRedirect('/dashboard/customer?tab=1')).toBe('/dashboard/customer?tab=1')
  })
  it.each(['//evil.example', '/\\evil.example', 'https://evil.example', 'javascript:alert(1)', '/\t/evil.example', '', null])(
    'rejects %p',
    (path) => expect(safeRedirect(path)).toBeNull()
  )
})

describe('pick', () => {
  it('drops fields that are not listed', () => {
    expect(pick({ status: 'active', user_id: 'x', role: undefined }, ['status', 'role'])).toEqual({ status: 'active', role: undefined })
  })
})

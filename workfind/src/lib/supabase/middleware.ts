import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { safeRedirect } from '@/lib/auth/redirect'
import { getSupabaseUrl, getSupabaseAnonKey } from './client'

const isUnder = (pathname: string, root: string) => pathname === root || pathname.startsWith(root + '/')

/** Refreshes the session cookie and keeps people out of dashboards that aren't theirs. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(getSupabaseUrl(), getSupabaseAnonKey(), {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
      },
    },
  })

  // A redirect is a new response, so refreshed cookies have to be copied over.
  const redirectTo = (url: URL) => {
    const redirect = NextResponse.redirect(url)
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie))
    return redirect
  }

  const { data: { user } } = await supabase.auth.getUser()
  const { pathname, search, searchParams } = request.nextUrl
  const isAdminApi = isUnder(pathname, '/api/admin')
  const isAdminPage = isUnder(pathname, '/dashboard/admin')
  const isProviderPage = isUnder(pathname, '/dashboard/provider')

  if (!user) {
    if (isAdminApi) return NextResponse.json({ error: 'Log in first.' }, { status: 401 })
    if (isUnder(pathname, '/dashboard') || isUnder(pathname, '/notifications')) {
      const url = new URL('/auth/login', request.url)
      url.searchParams.set('redirect', pathname + search)
      return redirectTo(url)
    }
    return response
  }

  if (pathname === '/auth/login' || pathname === '/auth/register') {
    return redirectTo(new URL(safeRedirect(searchParams.get('redirect')) ?? '/', request.url))
  }

  if (isAdminApi || isAdminPage || isProviderPage) {
    const { data: profile } = await supabase.from('profiles').select('role').eq('user_id', user.id).maybeSingle()
    const role = profile?.role ?? 'customer'
    if ((isAdminApi || isAdminPage) && role !== 'admin') {
      return isAdminApi
        ? NextResponse.json({ error: 'Only administrators can do this.' }, { status: 403 })
        : redirectTo(new URL('/dashboard/customer', request.url))
    }
    if (isProviderPage && role === 'customer') return redirectTo(new URL('/dashboard/customer', request.url))
  }

  return response
}

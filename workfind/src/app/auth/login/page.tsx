'use client'

import { Suspense, useState, type FormEvent } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { AuthShell, FormError, PasswordInput } from '@/components/auth/AuthShell'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useAuth } from '@/lib/auth/context'
import { safeRedirect } from '@/lib/auth/redirect'

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirect = safeRedirect(searchParams.get('redirect'))
  const { signIn } = useAuth()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(
    searchParams.get('error') === 'link'
      ? 'That link has expired or was already used. Try logging in, or ask for a new link.'
      : ''
  )

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const email = String(data.get('email')).trim()
    const password = String(data.get('password'))
    if (!email || !password) {
      setError('Enter your email and password.')
      return
    }

    setError('')
    setLoading(true)
    const { error } = await signIn(email, password).catch((err: Error) => ({ error: err }))
    if (error) {
      setError(
        /fetch|network/i.test(error.message)
          ? "We can't reach the login service right now. Try again in a few minutes."
          : error.message
      )
      setLoading(false)
      return
    }
    router.push(redirect ?? '/')
    router.refresh()
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <FormError>{error}</FormError>
      <Input name="email" label="Email" type="email" autoComplete="email" required />
      <PasswordInput name="password" label="Password" autoComplete="current-password" required />
      <Button type="submit" size="lg" fullWidth isLoading={loading}>Log in</Button>
      <p className="flex flex-wrap justify-between gap-2">
        <Link
          href={redirect ? `/auth/register?redirect=${encodeURIComponent(redirect)}` : '/auth/register'}
          className="font-semibold text-primary-700 underline underline-offset-4"
        >
          Create an account
        </Link>
        <Link href="/auth/forgot-password" className="text-secondary-600 underline underline-offset-4">Forgot password?</Link>
      </p>
    </form>
  )
}

export default function LoginPage() {
  return (
    <AuthShell title="Log in">
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthShell>
  )
}

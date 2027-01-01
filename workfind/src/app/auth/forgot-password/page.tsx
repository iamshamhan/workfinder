'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { AuthShell, FormError } from '@/components/auth/AuthShell'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useAuth } from '@/lib/auth/context'

export default function ForgotPasswordPage() {
  const { resetPassword } = useAuth()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [sentTo, setSentTo] = useState('')

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const email = String(new FormData(event.currentTarget).get('email')).trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Enter a valid email address.')
      return
    }
    setError('')
    setLoading(true)
    const { error } = await resetPassword(email).catch((err: Error) => ({ error: err }))
    setLoading(false)
    if (error) setError('The reset link was not sent. Try again in a few minutes.')
    else setSentTo(email)
  }

  return (
    <AuthShell title="Reset password" description={sentTo ? undefined : "Enter your email and we'll send you a link to set a new password."}>
      {sentTo ? (
        <p role="status" className="text-lg text-secondary-800">
          If <strong>{sentTo}</strong> has an account, a reset link is on its way. Check your spam folder if you don&apos;t see it.
        </p>
      ) : (
        <form onSubmit={onSubmit} className="space-y-5" noValidate>
          <FormError>{error}</FormError>
          <Input name="email" label="Email" type="email" autoComplete="email" required />
          <Button type="submit" size="lg" fullWidth isLoading={loading}>Send reset link</Button>
        </form>
      )}
      <Link href="/auth/login" className="mt-6 inline-block font-semibold text-primary-700 underline underline-offset-4">Back to log in</Link>
    </AuthShell>
  )
}

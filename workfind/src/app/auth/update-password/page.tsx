'use client'

import { useState, type FormEvent } from 'react'
import { AuthShell, FormError, PasswordInput } from '@/components/auth/AuthShell'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/lib/auth/context'

export default function UpdatePasswordPage() {
  const { user, loading: checking, updatePassword } = useAuth()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const password = String(new FormData(event.currentTarget).get('password'))
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
      setError('Use at least 8 characters, with a capital letter, a small letter and a number.')
      return
    }
    setError('')
    setSaving(true)
    const { error } = await updatePassword(password).catch((err: Error) => ({ error: err }))
    setSaving(false)
    if (error) setError(error.message)
    else setDone(true)
  }

  if (done) {
    return (
      <AuthShell title="Password changed">
        <p role="status" className="text-secondary-700">You&apos;re logged in with your new password.</p>
        <Button href="/" size="lg" className="mt-6">Go to the home page</Button>
      </AuthShell>
    )
  }

  if (!checking && !user) {
    return (
      <AuthShell title="Link expired" description="Reset links work once and only for a short time. Ask for a new one to carry on.">
        <Button href="/auth/forgot-password" size="lg">Send a new link</Button>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="New password">
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        <FormError>{error}</FormError>
        <PasswordInput
          name="password"
          label="New password"
          autoComplete="new-password"
          hint="At least 8 characters, with a capital letter, a small letter and a number."
          required
        />
        <Button type="submit" size="lg" fullWidth isLoading={saving} disabled={checking}>Change password</Button>
      </form>
    </AuthShell>
  )
}

'use client'

import { Suspense, useState, type FormEvent } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { AuthShell, FormError, PasswordInput } from '@/components/auth/AuthShell'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useAuth } from '@/lib/auth/context'
import { safeRedirect } from '@/lib/auth/redirect'

const roles = [
  { value: 'customer', title: 'I need work done', text: 'Post jobs, compare quotes and save providers.' },
  { value: 'provider', title: 'I offer services', text: 'List your services and quote on jobs.' },
] as const

function validate(data: Record<string, string>) {
  const errors: Record<string, string> = {}
  if (data.fullName.trim().length < 2) errors.fullName = 'Enter your name.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) errors.email = 'Enter a valid email address.'
  if (data.password.length < 8 || !/[A-Z]/.test(data.password) || !/[a-z]/.test(data.password) || !/\d/.test(data.password)) {
    errors.password = 'Use at least 8 characters, with a capital letter, a small letter and a number.'
  }
  if (!data.terms) errors.terms = 'Agree to the terms to create an account.'
  return errors
}

function RegisterForm() {
  const searchParams = useSearchParams()
  const redirect = safeRedirect(searchParams.get('redirect'))
  const { signUp } = useAuth()
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [sentTo, setSentTo] = useState('')

  const loginHref = redirect ? `/auth/login?redirect=${encodeURIComponent(redirect)}` : '/auth/login'

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
    const found = validate(data)
    setErrors(found)
    if (Object.keys(found).length) return

    setLoading(true)
    const email = data.email.trim()
    const { error, needsConfirmation } = await signUp(email, data.password, data.fullName.trim(), data.role as 'customer' | 'provider')
      .catch((err: Error) => ({ error: err, needsConfirmation: true }))
    setLoading(false)
    if (error) {
      setErrors({
        form: /fetch|network|internal/i.test(error.message)
          ? "We can't create accounts right now. Try again in a few minutes."
          : error.message,
      })
      return
    }
    if (needsConfirmation) setSentTo(email)
    // The server set the session, so a full load is needed to pick it up.
    else window.location.assign(redirect ?? '/')
  }

  if (sentTo) {
    return (
      <div role="status">
        <p className="text-lg text-secondary-800">
          We sent a link to <strong>{sentTo}</strong>. Open it to confirm your email, then log in.
        </p>
        <Button href={loginHref} size="lg" className="mt-6">Go to log in</Button>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <FormError>{errors.form}</FormError>
      <fieldset>
        <legend className="visually-hidden">What do you want to do?</legend>
        <div className="grid gap-2">
          {roles.map((role) => (
            <label
              key={role.value}
              className="flex cursor-pointer items-start gap-3 rounded-lg border border-secondary-300 p-4 has-checked:border-primary-600 has-checked:bg-primary-50 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary-600"
            >
              <input
                type="radio"
                name="role"
                value={role.value}
                defaultChecked={role.value === (searchParams.get('role') === 'provider' ? 'provider' : 'customer')}
                className="mt-1 h-4 w-4"
              />
              <span>
                <span className="block font-semibold text-secondary-900">{role.title}</span>
                <span className="block text-sm text-secondary-600">{role.text}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <Input name="fullName" label="Your name" autoComplete="name" error={errors.fullName} required />
      <Input name="email" label="Email" type="email" autoComplete="email" error={errors.email} required />
      <PasswordInput
        name="password"
        label="Password"
        autoComplete="new-password"
        hint="At least 8 characters, with a capital letter, a small letter and a number."
        error={errors.password}
        required
      />
      <div>
        <label className="flex items-start gap-3 text-secondary-700">
          <input type="checkbox" name="terms" className="mt-1 h-4 w-4 shrink-0" aria-invalid={!!errors.terms} />
          <span>
            I agree to the <Link href="/terms" className="text-primary-700 underline">terms</Link> and{' '}
            <Link href="/privacy" className="text-primary-700 underline">privacy policy</Link>
          </span>
        </label>
        {errors.terms && <p role="alert" className="mt-1.5 text-sm text-error-600">{errors.terms}</p>}
      </div>
      <Button type="submit" size="lg" fullWidth isLoading={loading}>Create account</Button>
      <p className="text-secondary-600">
        Already have an account?{' '}
        <Link href={loginHref} className="font-semibold text-primary-700 underline underline-offset-4">Log in</Link>
      </p>
    </form>
  )
}

export default function RegisterPage() {
  return (
    <AuthShell title="Sign up">
      <Suspense>
        <RegisterForm />
      </Suspense>
    </AuthShell>
  )
}

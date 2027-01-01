'use client'

import { useState, type ReactNode } from 'react'
import { Input, type InputProps } from '@/components/ui/Input'

export function AuthShell({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <div className="bg-accent-400 px-4 py-10 md:py-16">
      <div className="mx-auto w-full max-w-md rounded-xl bg-white p-6 ring-2 ring-secondary-900 sm:p-8">
        <h1 className="font-sign text-5xl text-secondary-900">{title}</h1>
        {description && <p className="mt-3 text-secondary-600">{description}</p>}
        <div className="mt-7">{children}</div>
      </div>
    </div>
  )
}

export function FormError({ children }: { children: ReactNode }) {
  if (!children) return null
  return (
    <p role="alert" className="rounded-lg bg-error-50 px-4 py-3 text-error-800">
      {children}
    </p>
  )
}

export function PasswordInput(props: InputProps) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="relative">
      <Input {...props} type={visible ? 'text' : 'password'} />
      <button
        type="button"
        onClick={() => setVisible(!visible)}
        className="absolute right-0 top-0 text-sm font-semibold text-primary-700 underline underline-offset-4"
        aria-label={visible ? 'Hide password' : 'Show password'}
      >
        {visible ? 'Hide' : 'Show'}
      </button>
    </div>
  )
}

/** Only paths on this site are allowed, so a link cannot send people elsewhere after login. */
export function safeRedirect(path: string | null) {
  return path && /^\/(?![/\\])/.test(path) ? path : null
}

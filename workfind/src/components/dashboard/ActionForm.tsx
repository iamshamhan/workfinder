'use client'

import { useState, useTransition, type FormEvent, type ReactNode } from 'react'
import { Button, type ButtonProps } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import type { ActionResult, FormAction } from '@/lib/action-state'

/**
 * A form for server actions. It submits by hand because React empties a
 * `<form action>` afterwards, which would lose what was typed on an error.
 */
export function ActionForm({
  action,
  children,
  submit,
  submitProps,
  confirm,
  className,
  before,
  extra,
}: {
  action: FormAction
  children?: ReactNode
  submit: string
  submitProps?: Omit<ButtonProps, 'type' | 'isLoading' | 'children'>
  confirm?: string
  className?: string
  /** Runs in the browser first, for example to upload files. */
  before?: (data: FormData) => Promise<void>
  /** A second submit button; its name and value are sent with the form. */
  extra?: ReactNode
}) {
  const [result, setResult] = useState<ActionResult>()
  const [pending, startTransition] = useTransition()

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (confirm && !window.confirm(confirm)) return
    const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter)
    setResult(undefined)
    startTransition(async () => {
      try {
        await before?.(data)
      } catch (error) {
        setResult({ error: error instanceof Error ? error.message : 'Something went wrong. Try again.' })
        return
      }
      setResult(await action(data))
    })
  }

  return (
    <form onSubmit={onSubmit} className={cn('space-y-5', className)}>
      {children}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button {...submitProps} type="submit" isLoading={pending}>{submit}</Button>
        {extra}
        <div aria-live="polite" className="empty:-ml-4">
          {result?.error && <p className="text-error-700">{result.error}</p>}
          {result?.success && <p className="text-primary-700">{result.success}</p>}
        </div>
      </div>
    </form>
  )
}

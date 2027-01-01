'use client'

import { useId, useState, type ReactNode } from 'react'
import { ActionForm } from '@/components/dashboard/ActionForm'
import { Button, type ButtonProps } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import type { FormAction } from '@/lib/action-state'

/** A decision that needs a few words, asked for in a dialog. */
export function ReasonButton({
  action, label, title, question, hint, optional, variant = 'outline', children,
}: {
  action: FormAction
  label: string
  title: string
  question: string
  hint?: string
  optional?: boolean
  variant?: ButtonProps['variant']
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <>
      <Button size="sm" variant={variant} onClick={() => setOpen(true)}>{label}</Button>
      <Modal isOpen={open} onClose={() => setOpen(false)} title={title}>
        <ActionForm
          action={async (data) => {
            const result = await action(data)
            if (!result?.error) setOpen(false)
            return result
          }}
          submit={label}
        >
          {children}
          <Textarea id={id} name="reason" label={question} hint={hint} required={!optional} maxLength={1000} rows={4} />
        </ActionForm>
      </Modal>
    </>
  )
}

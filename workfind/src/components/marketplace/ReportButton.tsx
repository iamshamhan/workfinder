'use client'

import { useState } from 'react'
import { usePathname } from 'next/navigation'
import { Flag } from 'lucide-react'
import { sendReport } from '@/app/dashboard/actions'
import { ActionForm } from '@/components/dashboard/ActionForm'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { useAuth } from '@/lib/auth/context'
import { REPORT_REASONS, toOptions } from '@/lib/labels'

/** For a provider, pass the id of the person ("user"), not of the business. */
export function ReportButton({ type, id, what }: { type: 'user' | 'listing' | 'review'; id: string; what: string }) {
  const { user } = useAuth()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)} leftIcon={<Flag className="h-4 w-4" />}>Report {what}</Button>
      <Modal isOpen={open} onClose={() => setOpen(false)} title={`Report ${what}`}>
        {user ? (
          <ActionForm action={sendReport} submit="Send report">
            <input type="hidden" name="reported_type" value={type} />
            <input type="hidden" name="reported_id" value={id} />
            <Select id={`reason-${id}`} name="reason" label="What is wrong?" required defaultValue="" options={[{ value: '', label: 'Choose a reason' }, ...toOptions(REPORT_REASONS)]} />
            <Textarea id={`report-${id}`} name="description" label="Tell us more (optional)" maxLength={2000} rows={4} />
          </ActionForm>
        ) : (
          <>
            <p className="text-secondary-700">Log in first, so we can tell you what we did about it.</p>
            <Button href={`/auth/login?redirect=${encodeURIComponent(pathname)}`} className="mt-5">Log in</Button>
          </>
        )}
      </Modal>
    </>
  )
}

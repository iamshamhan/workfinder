import { askForVerification } from '@/app/dashboard/provider/actions'
import { ActionForm } from '@/components/dashboard/ActionForm'
import { Button } from '@/components/ui/Button'
import { missingDetails } from '@/lib/dashboard/queries'
import type { ProviderProfile } from '@/types'

/** Only verified providers see jobs, so this explains the way there. */
export function VerificationNotice({ provider, onProfile }: { provider: ProviderProfile; onProfile?: boolean }) {
  if (provider.verification_status === 'verified') return null
  const missing = missingDetails(provider)
  const waiting = provider.verification_status === 'pending'
  return (
    <div className="mb-10 rounded-xl bg-accent-100 p-5 sm:p-6">
      <p className="text-lg font-semibold text-secondary-900">
        {waiting ? 'We are checking your business' : provider.verification_status === 'rejected' ? 'Your business was not verified' : 'Get verified to see jobs'}
      </p>
      <p className="mt-1 max-w-prose text-secondary-800">
        {waiting
          ? 'You will be able to see jobs and send quotations once you are verified. Until then you can add your services.'
          : missing.length
            ? `Customers' jobs are only shown to verified providers. First add ${missing.join(', ')}.`
            : "Customers' jobs are only shown to verified providers. Your profile is ready, so ask us to check it."}
      </p>
      {!waiting && (
        <div className="mt-4">
          {missing.length === 0 ? (
            <ActionForm action={askForVerification} submit="Ask to be verified" />
          ) : (
            !onProfile && <Button href="/dashboard/provider/profile">Complete my profile</Button>
          )}
        </div>
      )}
    </div>
  )
}

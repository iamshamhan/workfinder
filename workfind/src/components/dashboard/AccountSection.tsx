import { Button } from '@/components/ui/Button'
import { Section } from './kit'

export function AccountSection({ email }: { email: string }) {
  return (
    <Section title="Login" className="max-w-xl border-t border-secondary-200 pt-8">
      <p className="text-secondary-700">You log in as <span className="break-all font-medium text-secondary-900">{email}</span>.</p>
      <Button href="/auth/update-password" variant="outline" size="sm" className="mt-4">Change password</Button>
    </Section>
  )
}

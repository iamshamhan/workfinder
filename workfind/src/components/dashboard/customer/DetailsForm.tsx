'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { saveDetails } from '@/app/dashboard/customer/actions'
import { ActionForm } from '@/components/dashboard/ActionForm'
import { PhotoField } from '@/components/dashboard/fields'
import { Avatar } from '@/components/ui/Avatar'
import { Input } from '@/components/ui/Input'
import { upload } from '@/lib/upload'
import type { Profile } from '@/types'

export function DetailsForm({ profile }: { profile: Profile }) {
  const router = useRouter()
  const [photo, setPhoto] = useState<File[]>([])

  async function save(data: FormData) {
    const result = await saveDetails(data)
    if (!result?.error) {
      setPhoto([])
      router.refresh()
    }
    return result
  }

  return (
    <ActionForm
      action={save}
      before={async (data) => {
        if (photo[0]) data.set('avatar_url', (await upload('profile-pictures', profile.user_id, photo[0])).url)
      }}
      submit="Save details"
      className="max-w-xl"
    >
      <div className="flex items-end gap-5">
        <Avatar src={profile.avatar_url} fallback={profile.full_name ?? profile.email} size="2xl" />
        <PhotoField label="New photo" files={photo} onChange={setPhoto} max={1} />
      </div>
      <Input name="full_name" label="Your name" required maxLength={100} autoComplete="name" defaultValue={profile.full_name ?? ''} />
      <Input name="phone" label="Phone" type="tel" autoComplete="tel" placeholder="077 123 4567" defaultValue={profile.phone ?? ''} />
      <Input name="whatsapp" label="WhatsApp" type="tel" placeholder="077 123 4567" defaultValue={profile.whatsapp ?? ''} />
      <p className="text-sm text-secondary-500">Only providers you contact, or who send you a quotation, can see your numbers.</p>
    </ActionForm>
  )
}

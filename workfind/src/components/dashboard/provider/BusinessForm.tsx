'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { saveBusiness } from '@/app/dashboard/provider/actions'
import { ActionForm } from '@/components/dashboard/ActionForm'
import { CheckboxGroup, LocationFields, PhotoField, type CategoryOption } from '@/components/dashboard/fields'
import { Avatar } from '@/components/ui/Avatar'
import { Input, Textarea } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { SRI_LANKAN_DISTRICTS } from '@/constants/sri-lanka'
import { DELIVERY_LABELS, toOptions } from '@/lib/labels'
import { upload } from '@/lib/upload'
import type { ProviderProfile } from '@/types'

const legend = 'mb-4 text-xl font-semibold text-secondary-900'

export function BusinessForm({ provider, categories, chosen }: { provider: ProviderProfile; categories: CategoryOption[]; chosen: string[] }) {
  const router = useRouter()
  const [logo, setLogo] = useState<File[]>([])
  const [cover, setCover] = useState<File[]>([])
  const [trade, setTrade] = useState(provider.main_category_id ?? '')

  async function save(data: FormData) {
    const result = await saveBusiness(data)
    if (!result?.error) {
      setLogo([])
      setCover([])
      router.refresh()
    }
    return result
  }

  return (
    <ActionForm
      action={save}
      before={async (data) => {
        if (logo[0]) data.set('business_logo_url', (await upload('business-logos', provider.id, logo[0])).url)
        if (cover[0]) data.set('cover_image_url', (await upload('cover-images', provider.id, cover[0])).url)
      }}
      submit="Save profile"
      submitProps={{ size: 'lg' }}
      className="max-w-2xl space-y-10"
    >
      <fieldset className="space-y-5">
        <legend className={legend}>Your business</legend>
        <Input name="business_name" label="Business name" required maxLength={100} defaultValue={provider.business_name} />
        <Select name="main_category_id" label="Your trade" value={trade} onChange={setTrade} options={[{ value: '', label: 'Choose your trade' }, ...categories.map((c) => ({ value: c.id, label: c.name }))]} />
        <CheckboxGroup key={trade} legend="Other trades you take jobs in (optional)" name="other_categories" options={categories.filter((c) => c.id !== trade).map((c) => ({ value: c.id, label: c.name }))} selected={chosen} />
        <Input name="short_intro" label="Short introduction" maxLength={160} placeholder="Leaks, taps and bathroom fittings across Colombo" hint="One sentence, shown at the top of your page." defaultValue={provider.short_intro ?? ''} />
        <Textarea name="description" label="About your work" maxLength={5000} rows={6} defaultValue={provider.description ?? ''} />
        <Input name="years_experience" label="Years of experience" type="number" inputMode="numeric" min={0} max={80} defaultValue={provider.years_experience ?? ''} />
        <CheckboxGroup legend="Languages" name="languages" options={['Sinhala', 'Tamil', 'English'].map((name) => ({ value: name, label: name }))} selected={provider.languages} />
      </fieldset>

      <fieldset className="space-y-5">
        <legend className={legend}>Pictures</legend>
        <div className="flex items-end gap-5">
          <Avatar src={provider.business_logo_url} fallback={provider.business_name} size="2xl" shape="square" />
          <PhotoField label={provider.business_logo_url ? 'New logo' : 'Logo'} files={logo} onChange={setLogo} max={1} />
        </div>
        <div>
          {provider.cover_image_url && (
            // eslint-disable-next-line @next/next/no-img-element -- a small preview of the provider's own photo
            <img src={provider.cover_image_url} alt="Current cover" className="mb-4 h-28 w-full max-w-md rounded-lg object-cover" />
          )}
          <PhotoField label={provider.cover_image_url ? 'New cover photo' : 'Cover photo'} files={cover} onChange={setCover} max={1} hint="A wide photo of your work or your team." />
        </div>
      </fieldset>

      <fieldset className="space-y-5">
        <legend className={legend}>Where you work</legend>
        <LocationFields district={provider.district} city={provider.city} />
        <CheckboxGroup legend="Other districts you travel to" name="service_coverage" options={SRI_LANKAN_DISTRICTS.map((d) => ({ value: d.id, label: d.name }))} selected={provider.service_coverage} />
        <CheckboxGroup legend="How you work" name="service_delivery_types" options={toOptions(DELIVERY_LABELS)} selected={provider.service_delivery_types} />
      </fieldset>

      <fieldset className="space-y-5">
        <legend className={legend}>How customers reach you</legend>
        <p className="text-secondary-600">These are shown to everyone on your page.</p>
        <Input name="phone" label="Phone" type="tel" autoComplete="tel" placeholder="077 123 4567" defaultValue={provider.phone ?? ''} />
        <Input name="whatsapp" label="WhatsApp (optional)" type="tel" placeholder="077 123 4567" defaultValue={provider.whatsapp ?? ''} />
        <Input name="email" label="Email (optional)" type="email" defaultValue={provider.email ?? ''} />
      </fieldset>
    </ActionForm>
  )
}

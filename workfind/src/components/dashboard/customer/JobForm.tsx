'use client'

import { useRef, useState } from 'react'
import { postJob } from '@/app/dashboard/customer/actions'
import { ActionForm } from '@/components/dashboard/ActionForm'
import { CategoryFields, CheckboxGroup, LocationFields, PhotoField, type CategoryOption } from '@/components/dashboard/fields'
import { Input, Textarea } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { CONTACT_LABELS, URGENCY_LABELS, toOptions } from '@/lib/labels'
import { newId, upload } from '@/lib/upload'

export function JobForm({ userId, categories, category, minDate }: { userId: string; categories: CategoryOption[]; category?: string; minDate: string }) {
  const [photos, setPhotos] = useState<File[]>([])
  // Kept between tries, so a second attempt does not upload the same photo twice.
  const sent = useRef({ id: '', paths: new Map<File, string>() })

  async function uploadPhotos(data: FormData) {
    sent.current.id ||= newId()
    const { id, paths } = sent.current
    data.set('id', id)
    for (const photo of photos) {
      if (!paths.has(photo)) paths.set(photo, (await upload('job-attachments', `${userId}/${id}`, photo)).path)
      data.append('reference_images[]', paths.get(photo)!)
    }
  }

  return (
    <ActionForm action={postJob} before={uploadPhotos} submit="Post job" submitProps={{ size: 'lg' }} className="max-w-2xl space-y-6">
      <Input name="title" label="What do you need done?" required minLength={5} maxLength={100} placeholder="Fix a leaking kitchen tap" />
      <CategoryFields categories={categories} category={category} />
      <Textarea
        name="description"
        label="Describe the work"
        required
        minLength={20}
        maxLength={5000}
        rows={6}
        placeholder="What is wrong, the size of the job, and anything they should bring"
      />
      <PhotoField label="Photos (optional)" files={photos} onChange={setPhotos} max={10} hint="Photos help providers give a closer price. Only providers in this trade can see them." />
      <LocationFields required />
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-secondary-700">Budget in rupees (optional)</legend>
        <div className="grid grid-cols-2 gap-5">
          <Input id="budget-min" name="budget_min" type="number" inputMode="numeric" min={1} placeholder="From" aria-label="Lowest budget" />
          <Input id="budget-max" name="budget_max" type="number" inputMode="numeric" min={1} placeholder="To" aria-label="Highest budget" />
        </div>
      </fieldset>
      <div className="grid gap-5 sm:grid-cols-2">
        <Select name="urgency" label="How soon?" defaultValue="normal" options={toOptions(URGENCY_LABELS)} />
        <Input name="preferred_date" label="Best date (optional)" type="date" min={minDate} />
      </div>
      <CheckboxGroup legend="Providers can reach me by" name="contact_preferences" options={toOptions(CONTACT_LABELS)} selected={['in_app']} />
    </ActionForm>
  )
}

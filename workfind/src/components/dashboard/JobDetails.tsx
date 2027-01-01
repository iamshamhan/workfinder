import type { SupabaseClient } from '@supabase/supabase-js'
import type { JobWithCategory } from '@/lib/dashboard/queries'
import { budgetLabel, CONTACT_LABELS, placeName, URGENCY_LABELS } from '@/lib/labels'
import { formatDate } from '@/lib/utils'
import { Facts } from './kit'

/** What the customer wrote, shown the same way to them and to providers. */
export async function JobDetails({ job, supabase }: { job: JobWithCategory; supabase: SupabaseClient }) {
  // The photos are private, so each visit gets links that stop working after an hour.
  const { data: links } = job.reference_images.length
    ? await supabase.storage.from('job-attachments').createSignedUrls(job.reference_images, 3600)
    : { data: [] }
  const photos = (links ?? []).flatMap((link) => link.signedUrl ?? [])

  return (
    <div className="space-y-6">
      <p className="max-w-prose whitespace-pre-line leading-relaxed text-secondary-800">{job.description}</p>
      {photos.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {photos.map((photo, index) => (
            <li key={photo}>
              <a href={photo} target="_blank" rel="noopener noreferrer" className="block h-28 w-28 overflow-hidden rounded-lg bg-secondary-100">
                {/* eslint-disable-next-line @next/next/no-img-element -- a private link that changes on every visit */}
                <img src={photo} alt={`Photo ${index + 1} of the job`} className="h-full w-full object-cover" loading="lazy" />
              </a>
            </li>
          ))}
        </ul>
      )}
      <Facts
        items={[
          ['Category', [job.category?.name, job.subcategory?.name].filter(Boolean).join(', ')],
          ['Place', placeName(job.city, job.district)],
          ['Budget', budgetLabel(job.budget_min, job.budget_max)],
          ['When', URGENCY_LABELS[job.urgency]],
          ['Best date', job.preferred_date && formatDate(job.preferred_date)],
          ['Contact by', job.contact_preferences.map((method) => CONTACT_LABELS[method]).join(', ')],
          ['Posted', formatDate(job.created_at)],
        ]}
      />
    </div>
  )
}

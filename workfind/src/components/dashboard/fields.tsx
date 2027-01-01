'use client'

import { useEffect, useMemo, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { Select } from '@/components/ui/Select'
import { SRI_LANKAN_CITIES, SRI_LANKAN_DISTRICTS } from '@/constants/sri-lanka'

const districts = SRI_LANKAN_DISTRICTS.map((d) => ({ value: d.id, label: d.name }))

export function LocationFields({ district = '', city = '', required }: { district?: string | null; city?: string | null; required?: boolean }) {
  const [chosen, setChosen] = useState(district ?? '')
  const cities = SRI_LANKAN_CITIES[chosen] ?? []
  // Keep a town that was saved before but is not in the list.
  const options = city && chosen === district && !cities.includes(city) ? [city, ...cities] : cities
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Select
        name="district"
        label="District"
        required={required}
        value={chosen}
        onChange={setChosen}
        options={[{ value: '', label: 'Choose a district' }, ...districts]}
      />
      <Select
        key={chosen}
        name="city"
        label="Town (optional)"
        disabled={!chosen}
        defaultValue={chosen === district ? city ?? '' : ''}
        options={[{ value: '', label: chosen ? 'Any town' : 'Choose a district first' }, ...options.map((name) => ({ value: name, label: name }))]}
      />
    </div>
  )
}

export type CategoryOption = { id: string; name: string; subcategories: { id: string; name: string }[] }

export function CategoryFields({ categories, category = '', subcategory = '' }: { categories: CategoryOption[]; category?: string; subcategory?: string | null }) {
  const [chosen, setChosen] = useState(category)
  const subcategories = categories.find((item) => item.id === chosen)?.subcategories ?? []
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Select
        name="category_id"
        label="Category"
        required
        value={chosen}
        onChange={setChosen}
        options={[{ value: '', label: 'Choose a category' }, ...categories.map((item) => ({ value: item.id, label: item.name }))]}
      />
      <Select
        key={chosen}
        name="subcategory_id"
        label="Type of work (optional)"
        disabled={subcategories.length === 0}
        defaultValue={chosen === category ? subcategory ?? '' : ''}
        options={[{ value: '', label: chosen ? 'Any' : 'Choose a category first' }, ...subcategories.map((item) => ({ value: item.id, label: item.name }))]}
      />
    </div>
  )
}

export function CheckboxGroup({ legend, name, options, selected = [] }: { legend: string; name: string; options: { value: string; label: string }[]; selected?: string[] }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-secondary-700">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-secondary-300 px-3 text-secondary-800 hover:border-secondary-400 has-checked:border-primary-600 has-checked:bg-primary-50"
          >
            <input type="checkbox" name={`${name}[]`} value={option.value} defaultChecked={selected.includes(option.value)} className="h-5 w-5" />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function Preview({ file, onRemove }: { file: File; onRemove: () => void }) {
  const url = useMemo(() => URL.createObjectURL(file), [file])
  useEffect(() => () => URL.revokeObjectURL(url), [url])
  return (
    <li className="relative h-24 w-24">
      {/* eslint-disable-next-line @next/next/no-img-element -- a local preview, not a hosted image */}
      <img src={url} alt={file.name} className="h-full w-full rounded-lg object-cover" />
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${file.name}`}
        className="absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full border border-secondary-300 bg-white text-secondary-800"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </li>
  )
}

/** Chooses photos and shows them; the form uploads them when it is sent. */
export function PhotoField({ label, files, onChange, max, hint }: { label: string; files: File[]; onChange: (files: File[]) => void; max: number; hint?: string }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-secondary-700">{label}</p>
      <ul className="flex flex-wrap gap-4">
        {files.map((file) => (
          <Preview key={`${file.name}-${file.lastModified}-${file.size}`} file={file} onRemove={() => onChange(files.filter((item) => item !== file))} />
        ))}
        {files.length < max && (
          <li>
            <label className="flex h-24 w-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-secondary-400 text-sm font-medium text-secondary-700 hover:bg-secondary-50 has-focus-visible:ring-2 has-focus-visible:ring-primary-500">
              <ImagePlus className="h-6 w-6" aria-hidden="true" />
              Add photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple={max > 1}
                className="sr-only"
                onChange={(event) => {
                  const added = Array.from(event.target.files ?? [])
                  const isNew = (file: File) => !files.some((old) => old.name === file.name && old.size === file.size && old.lastModified === file.lastModified)
                  onChange([...files, ...added.filter(isNew)].slice(0, max))
                  event.target.value = ''
                }}
              />
            </label>
          </li>
        )}
      </ul>
      {hint && <p className="mt-2 text-sm text-secondary-500">{hint}</p>}
    </div>
  )
}

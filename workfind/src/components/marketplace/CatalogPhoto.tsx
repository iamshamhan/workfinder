'use client'

import Image from 'next/image'
import { useState } from 'react'
import { CategoryIcon } from './CategoryIcon'
import { signColour } from './signs'
import { cn } from '@/lib/utils'

/** A photo that fills its parent, or the trade's sign when there is no photo. */
export function CatalogPhoto({
  src,
  alt,
  slug,
  sizes,
  priority,
}: {
  src: string | null | undefined
  alt: string
  slug?: string
  sizes: string
  priority?: boolean
}) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) {
    return (
      <div className={cn('absolute inset-0 flex items-center justify-center', signColour(slug))} aria-hidden="true">
        <CategoryIcon slug={slug ?? ''} className="h-10 w-10" />
      </div>
    )
  }
  return (
    <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" onError={() => setFailed(true)} />
  )
}

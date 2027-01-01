'use client'

import { useEffect } from 'react'
import { Button } from '@/components/ui/Button'

export default function DashboardError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => console.error(error), [error])
  return (
    <div className="container py-16">
      <h1 className="font-sign text-4xl text-secondary-900">This page didn&apos;t load</h1>
      <p className="mt-3 max-w-prose text-secondary-600">WorkFind couldn&apos;t reach your data. Check your connection, then try again.</p>
      <Button onClick={reset} className="mt-6">Try again</Button>
    </div>
  )
}

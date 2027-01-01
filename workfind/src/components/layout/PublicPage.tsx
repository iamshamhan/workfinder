import type { ReactNode } from 'react'

export function PublicPage({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <div className="container py-10 md:py-16">
      <div className="max-w-3xl">
        <h1 className="font-sign text-5xl text-secondary-900 md:text-6xl">{title}</h1>
        <p className="mt-5 text-lg leading-relaxed text-secondary-600">{description}</p>
        <div className="mt-10">{children}</div>
      </div>
    </div>
  )
}

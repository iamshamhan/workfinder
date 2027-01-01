import type { Metadata } from 'next'
import Link from 'next/link'
import { SRI_LANKAN_DISTRICTS, SRI_LANKAN_PROVINCES } from '@/constants/sri-lanka'

export const metadata: Metadata = {
  title: 'Service Locations',
  description: 'Find service providers by Sri Lankan district.',
}

export default function LocationsPage() {
  return (
    <div>
      <section>
        <div className="container pt-10 md:pt-16">
          <h1 className="font-sign text-5xl text-secondary-900 md:text-6xl">Find services by district</h1>
          <p className="mt-4 max-w-2xl text-lg text-secondary-600">
            Choose your district to see who works there.
          </p>
        </div>
      </section>
      <section className="container grid gap-x-8 gap-y-6 py-10 md:grid-cols-2 lg:grid-cols-3">
        {SRI_LANKAN_PROVINCES.map((province) => {
          const districts = SRI_LANKAN_DISTRICTS.filter((district) => district.province === province)
          return (
            <div key={province} className="border-t border-secondary-200 pt-4">
              <h2 className="font-semibold text-secondary-900">{province} Province</h2>
              <ul className="mt-4 space-y-2">
                {districts.map((district) => (
                  <li key={district.id}>
                    <Link href={`/browse?district=${district.id}`} className="text-secondary-700 hover:text-primary-700">
                      {district.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </section>
    </div>
  )
}

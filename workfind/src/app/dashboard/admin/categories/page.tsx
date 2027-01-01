import type { Metadata } from 'next'
import { CategoryForm } from '@/components/dashboard/admin/CategoryForm'
import { PageHeader, Row, Rows, Section, Status } from '@/components/dashboard/kit'
import { requireRole } from '@/lib/auth/session'
import type { Category, Subcategory } from '@/types'

export const metadata: Metadata = { title: 'Categories' }

const summaryClass = 'flex min-h-11 cursor-pointer items-center gap-2 font-medium text-secondary-900'

export default async function AdminCategoriesPage() {
  const { supabase } = await requireRole('admin')
  const { data, error } = await supabase
    .from('categories').select('*, subcategories (*)')
    .order('display_order').order('display_order', { referencedTable: 'subcategories' })
  if (error) throw error
  const categories = data as (Category & { subcategories: Subcategory[] })[]
  const next = (rows: { display_order: number }[]) => Math.max(0, ...rows.map((row) => row.display_order)) + 1

  return (
    <>
      <PageHeader title="Categories" description="Hide a category instead of deleting it, so services and jobs already in it keep working." />
      <Rows>
        {categories.map((category) => (
          <Row key={category.id} className="py-2 sm:py-2">
            <details>
              <summary className={summaryClass}>
                {category.name}
                <span className="font-normal text-secondary-500">{category.subcategories.length} kinds of work</span>
                {!category.is_active && <Status value="hidden" />}
              </summary>
              <div className="pb-5 pt-3">
                <CategoryForm category={category} />
                <h2 className="mt-8 font-semibold text-secondary-900">Kinds of work</h2>
                <ul className="mt-2 divide-y divide-secondary-200 border-y border-secondary-200">
                  {category.subcategories.map((subcategory) => (
                    <li key={subcategory.id}>
                      <details>
                        <summary className={summaryClass}>{subcategory.name}{!subcategory.is_active && <Status value="hidden" />}</summary>
                        <div className="pb-5 pt-2"><CategoryForm category={subcategory} parent={category.id} /></div>
                      </details>
                    </li>
                  ))}
                  <li>
                    <details>
                      <summary className={`${summaryClass} text-primary-700`}>Add a kind of work</summary>
                      <div className="pb-5 pt-2"><CategoryForm key={category.subcategories.length} parent={category.id} nextOrder={next(category.subcategories)} /></div>
                    </details>
                  </li>
                </ul>
              </div>
            </details>
          </Row>
        ))}
      </Rows>
      <Section title="Add a category"><CategoryForm key={categories.length} nextOrder={next(categories)} /></Section>
    </>
  )
}

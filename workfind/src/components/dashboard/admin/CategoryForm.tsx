import { saveCategory } from '@/app/dashboard/admin/actions'
import { ActionForm } from '@/components/dashboard/ActionForm'
import { Input } from '@/components/ui/Input'
import type { Category, Subcategory } from '@/types'

/** With "parent", edits a kind of work inside that category. */
export function CategoryForm({ category, parent, nextOrder = 0 }: { category?: Category | Subcategory; parent?: string; nextOrder?: number }) {
  const key = category?.id ?? `new-${parent ?? 'category'}`
  return (
    <ActionForm action={saveCategory} submit={category ? 'Save' : 'Add'} submitProps={{ size: 'sm' }} className="max-w-xl space-y-4">
      {category && <input type="hidden" name="id" value={category.id} />}
      {parent && <input type="hidden" name="parent" value={parent} />}
      <div className="grid gap-4 sm:grid-cols-[1fr_7rem]">
        <Input id={`name-${key}`} name="name" label="Name" required maxLength={60} defaultValue={category?.name} />
        <Input id={`order-${key}`} name="display_order" label="Position" type="number" inputMode="numeric" min={0} max={999} defaultValue={category?.display_order ?? nextOrder} />
      </div>
      <Input id={`description-${key}`} name="description" label="Description (optional)" maxLength={300} defaultValue={category?.description ?? ''} />
      <label className="flex min-h-11 items-center gap-3 text-secondary-800">
        <input type="checkbox" name="is_active" defaultChecked={category?.is_active ?? true} className="h-5 w-5" />
        Shown on WorkFind
      </label>
    </ActionForm>
  )
}

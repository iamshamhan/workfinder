import type { z } from 'zod'

/** What a form action returns when it does not redirect. */
export type ActionResult = { error?: string; success?: string } | void
export type FormAction = (data: FormData) => Promise<ActionResult>

/** Reads the named fields of a form through a schema; empty text counts as missing. */
export function parseForm<T extends z.ZodTypeAny>(schema: T, data: FormData): { data: z.infer<T>; error?: never } | { data?: never; error: string } {
  const values: Record<string, unknown> = {}
  for (const key of new Set(data.keys())) {
    if (key.startsWith('$')) continue
    const all = data.getAll(key).filter((value) => value !== '')
    if (all.length) values[key] = key.endsWith('[]') ? all : all[0]
  }
  for (const key of Object.keys(values)) {
    if (!key.endsWith('[]')) continue
    values[key.slice(0, -2)] = values[key]
    delete values[key]
  }
  const parsed = schema.safeParse(values)
  return parsed.success ? { data: parsed.data } : { error: parsed.error.issues[0].message }
}

/** Logs the real problem and tells the person something they can act on. */
export function failed(what: string, error: { message: string; code?: string }): { error: string } {
  console.error(`${what}:`, error)
  // Raised on purpose by the database rules, in words meant for people.
  if (error.code === '22023') return { error: error.message }
  return { error: `${what}. Try again in a moment.` }
}

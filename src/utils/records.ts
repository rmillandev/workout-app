import type { Entry, Journal, Plan, Session } from '../utils/workout'

export type Row = { id: string; kind: string; payload: Plan | { active: Session | null } | Entry }
export type Cache = { journal: Journal; pending: string[] }

export function rows(j: Journal): Row[] {
  return [
    { id: 'plan', kind: 'plan', payload: j.plan },
    { id: 'active', kind: 'active', payload: { active: j.active } },
    ...j.entries.map((payload) => ({ id: payload.id, kind: payload.kind, payload })),
  ]
}
export function unpack(records: Row[], fallback: Journal): Journal {
  const data: Journal = { plan: fallback.plan, active: null, entries: [] }
  for (const row of records) {
    if (row.kind === 'plan') data.plan = row.payload as Plan
    else if (row.kind === 'active') data.active = (row.payload as { active: Session | null }).active
    else data.entries.push(row.payload as Entry)
  }
  data.entries.sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      (b.kind === 'workout' ? b.start : 0) - (a.kind === 'workout' ? a.start : 0),
  )
  return data
}
export function mergePending(remote: Row[], local: Cache | null, initial: Journal): Cache {
  const pending = local?.pending ?? []
  const dirty = new Set(pending)
  const merged = remote.filter((row) => !dirty.has(row.id))
  if (local) merged.push(...rows(local.journal).filter((row) => dirty.has(row.id)))
  return { journal: unpack(merged, initial), pending }
}

export function changes(cache: Cache) {
  const byId = new Map(rows(cache.journal).map((row) => [row.id, row]))
  const changed: Row[] = []
  const removed: string[] = []
  for (const id of cache.pending) {
    const row = byId.get(id)
    if (row) changed.push(row)
    else removed.push(id)
  }
  return { changed, removed }
}

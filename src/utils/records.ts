import type { Entry, Journal, Plan, Session } from './workout'

export type Cache = { journal: Journal; pending: string[] }
type Changes = Partial<Pick<Plan, 'profile' | 'custom' | 'routines'>> & {
  active?: Session | null
  entries?: Entry[]
  removed?: string[]
}

const sections = new Set(['plan', 'profile', 'routines', 'custom', 'active'])
export function initialCache(journal: Journal): Cache {
  return { journal, pending: ['plan', 'active', ...journal.entries.map((e) => e.id)] }
}

// Se conserva la clave "plan" de los diarios locales anteriores y de la primera importación.
function changedPlan(plan: Plan, dirty: Set<string>) {
  const patch: Changes = {}
  for (const key of ['profile', 'custom', 'routines'] as const) {
    if (dirty.has('plan') || dirty.has(key)) Object.assign(patch, { [key]: plan[key] })
  }
  return patch
}

export function mergePending(remote: Journal, local: Cache | null): Cache {
  if (!local?.pending.length) return { journal: remote, pending: [] }
  const { journal, pending } = local
  const dirty = new Set(pending)
  const plan = { ...remote.plan, ...changedPlan(journal.plan, dirty) }
  if (dirty.has('custom') || dirty.has('plan')) {
    // El catálogo personal admite altas en varios dispositivos.
    const names = new Set(plan.custom.map((e) => e.name))
    plan.custom = [...plan.custom, ...remote.plan.custom.filter((e) => !names.has(e.name))]
  }
  const entries = [
    ...journal.entries.filter((e) => dirty.has(e.id)),
    ...remote.entries.filter((e) => !dirty.has(e.id)),
  ].sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      (b.kind === 'workout' ? b.start : 0) - (a.kind === 'workout' ? a.start : 0),
  )
  return {
    journal: { plan, active: dirty.has('active') ? journal.active : remote.active, entries },
    pending,
  }
}

// Un campo en blanco o a medio escribir puede estar en un borrador, nunca en una serie finalizada.
function draftForSync(s: Session | null) {
  if (!s) return null
  return {
    ...s,
    exercises: s.exercises.map((ex) => ({
      ...ex,
      sets: ex.sets.map((set) => {
        if (set.done) return set
        const weight = Number(set.weight)
        const reps = Number(set.reps)
        return {
          weight: set.weight !== '' && weight >= 0 && weight <= 9999 ? String(weight) : '',
          reps: Number.isInteger(reps) && reps > 0 && reps <= 999 ? String(reps) : '',
          done: false,
        }
      }),
    })),
  }
}

export function changes({ journal, pending }: Cache): Changes {
  const dirty = new Set(pending)
  const patch = changedPlan(journal.plan, dirty)
  if (dirty.has('active')) patch.active = draftForSync(journal.active)
  const ids = new Set(pending.filter((id) => !sections.has(id)))
  if (ids.size) {
    patch.entries = journal.entries.filter((e) => ids.delete(e.id))
    if (ids.size) patch.removed = [...ids]
  }
  return patch
}

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { changes, initialCache, mergePending } from '../src/utils/records.ts'
import { initialJournal, startWorkout } from '../src/utils/workout.ts'

test('el plan local antiguo se puede importar sin reenviar el catálogo compartido', () => {
  const journal = initialJournal()
  journal.plan.library = { groups: ['Pecho'], exercises: [] }
  journal.active = startWorkout(journal, journal.plan.routines[1])
  journal.active.exercises[1].sets[0].weight = '20'
  const patch = changes(initialCache(journal))
  const { profile, routines, custom } = journal.plan
  assert.deepEqual(patch, { profile, routines, custom, active: journal.active })
  const remote = initialJournal('Nube')
  const pending = mergePending(remote, { journal, pending: ['plan'] })
  assert.deepEqual(changes(pending), { profile, routines, custom })
})
test('una edición sin conexión conserva el historial remoto y las eliminaciones pendientes', () => {
  const remote = initialJournal('Nube')
  const local = initialJournal('Local')
  remote.entries = [
    { id: 'a', kind: 'measure', date: '2026-03-04', unit: 'kg', weight: 75 },
    { id: 'b', kind: 'run', date: '2026-03-01', seconds: 780, km: 2, notes: '' },
  ]
  local.active = startWorkout(local)
  const cache = mergePending(remote, { journal: local, pending: ['active', 'b'] })
  assert.deepEqual(cache.journal.entries, [remote.entries[0]])
  assert.equal(cache.journal.plan.profile.name, 'Nube')
  assert.equal(cache.journal.active.id, local.active.id)
  assert.deepEqual(changes(cache), { active: local.active, removed: ['b'], entries: [] })
})
test('las preferencias, el catálogo y las rutinas se sincronizan de forma independiente', () => {
  const remote = initialJournal('Nube')
  remote.plan.routines = []
  remote.active = startWorkout(remote)
  remote.plan.custom = [{ name: 'Ejercicio A', group: 'Pecho' }]
  const local = initialJournal('Local')
  local.plan.custom = [{ name: 'Ejercicio B', group: 'Piernas' }]
  const pending = mergePending(remote, { journal: local, pending: ['profile'] })
  assert.deepEqual(pending.journal.plan.routines, [])
  assert.deepEqual(pending.journal.active, remote.active)
  assert.deepEqual(changes(pending), { profile: local.plan.profile })
  const custom = mergePending(remote, { journal: local, pending: ['custom'] })
  assert.deepEqual(changes(custom), { custom: [...local.plan.custom, ...remote.plan.custom] })
  assert.deepEqual(changes({ journal: local, pending: ['routines'] }), {
    routines: local.plan.routines,
  })
  assert.deepEqual(changes({ journal: local, pending: ['active'] }), { active: null })
  assert.deepEqual(mergePending(remote, null), { journal: remote, pending: [] })
})
test('valores a medio escribir en una serie pendiente no invalidan el resto del borrador', () => {
  const journal = initialJournal()
  journal.active = startWorkout(journal, journal.plan.routines[0])
  const sets = journal.active.exercises[0].sets
  sets[0] = { weight: '0', reps: '15', done: true }
  sets[1] = { weight: '-5', reps: '0', done: false }
  const { active } = changes({ journal, pending: ['active'] })
  assert.deepEqual(active.exercises[0].sets[0], sets[0])
  assert.deepEqual(active.exercises[0].sets[1], { weight: '', reps: '', done: false })
  assert.equal(sets[1].weight, '-5')
})

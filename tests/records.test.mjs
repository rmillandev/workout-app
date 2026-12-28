import { test } from 'node:test'
import assert from 'node:assert/strict'
import { changes, rows, mergePending, unpack } from '../src/utils/records.ts'
import { initialJournal, startWorkout } from '../src/utils/workout.ts'
test('el borrador y el plan se recuperan sin compartir referencias tras serializar', () => {
  const journal = initialJournal()
  journal.active = startWorkout(journal, journal.plan.routines[1])
  journal.active.exercises[1].sets[0].weight = '20'
  const restored = unpack(JSON.parse(JSON.stringify(rows(journal))), initialJournal())
  assert.deepEqual(restored, journal)
  assert.notEqual(restored.active, journal.active)
})
test('una edición sin conexión conserva el historial remoto y respeta eliminaciones pendientes', () => {
  const remote = initialJournal('Nube')
  const local = initialJournal('Local')
  remote.entries = [
    { id: 'a', kind: 'measure', date: '2026-03-04', unit: 'kg', weight: 75 },
    { id: 'b', kind: 'run', date: '2026-03-01', seconds: 780, km: 2, notes: '' },
  ]
  local.active = startWorkout(local)
  const cache = mergePending(
    rows(remote),
    { journal: local, pending: ['active', 'b'] },
    initialJournal(),
  )
  assert.deepEqual(cache.journal.entries, [remote.entries[0]])
  assert.equal(cache.journal.plan.profile.name, 'Nube')
  assert.equal(cache.journal.active.id, local.active.id)
  const delta = changes(cache)
  assert.deepEqual(delta.removed, ['b'])
  assert.deepEqual(
    delta.changed.map((row) => row.id),
    ['active'],
  )
})

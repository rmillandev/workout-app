import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  completed,
  convert,
  finish,
  initialJournal,
  makeBlock,
  pace,
  previous,
  quantity,
  startWorkout,
  streak,
  validSet,
  volume,
  week,
} from '../src/utils/workout.ts'

test('una sesión parcial no cambia el plan ni guarda series pendientes', () => {
  const journal = initialJournal()
  assert.equal(journal.entries.length, 0)
  const routine = journal.plan.routines[0]
  const original = structuredClone(routine)
  const draft = startWorkout(journal, routine)
  assert.throws(() => finish(draft), /Completa/)
  draft.exercises[0].sets[0] = { done: true, weight: '52.5', reps: '8' }
  draft.exercises[1].sets[0] = { done: false, weight: '75', reps: '5' }
  const session = finish(draft, draft.start + 62000)
  assert.equal(session.seconds, 62)
  assert.equal(completed(session).length, 1)
  assert.equal(volume(session), 420)
  assert.equal(session.exercises.length, 1)
  assert.deepEqual(routine, original)
  assert.equal(draft.exercises.length, 6)
  assert.equal(previous([session], routine.exercises[0].name, 'kg')[0].weight, '52.5')
  const next = makeBlock(routine.exercises[0], [session], 'kg', 2, 10)
  assert.deepEqual(next.sets[0], { weight: '52.5', reps: '10', done: false })
  assert.equal(next.sets[1].weight, '')
})
test('peso corporal explícito, límites y conversiones', () => {
  assert.ok(validSet({ weight: '0', reps: '10' }))
  for (const weight of ['-1', '', 'a', '10000'])
    assert.equal(validSet({ weight, reps: '8' }), false)
  for (const reps of ['-1', '', '0', '5.5', '1000'])
    assert.equal(validSet({ weight: '20', reps }), false)
  assert.equal(convert(100, 'lb', 'kg'), 45.36)
  assert.equal(convert(100, 'kg', 'lb'), 220.46)
  assert.equal(quantity(1, 'día'), '1 día')
  assert.equal(quantity(2, 'sesión'), '2 sesiones')
})
test('semana local cruza año, días únicos, trote separado y ritmo por kilómetro', () => {
  const run = { kind: 'run', date: '2027-01-02', km: 5, seconds: 1530 }
  const entries = ['2027-01-01', '2027-01-01', '2026-12-31'].map((date) => ({
    kind: 'workout',
    date,
  }))
  assert.equal(streak([run, ...entries], '2027-01-02'), 2)
  assert.equal(streak([run, ...entries], '2027-01-03'), 0)
  assert.equal(week('2026-12-28')[6], '2027-01-03')
  assert.equal(week('2027-01-03')[0], '2026-12-28')
  assert.equal(pace(run), '05:06 min/km')
})
test('los ejercicios de ejemplo coinciden con el día asignado', () => {
  const plan = initialJournal().plan
  assert.equal(plan.routines.length, 5)
  assert.deepEqual(
    [...new Set(plan.routines[0].exercises.map((e) => e.group))],
    ['Pecho', 'Tríceps'],
  )
  assert.deepEqual(
    [...new Set(plan.routines[1].exercises.map((e) => e.group))],
    ['Espalda', 'Bíceps'],
  )
})

import type { Block, Entry, Exercise, Journal, Routine, Session, Unit } from '../utils/workout'

// Contrato de load_workout_journal. jsonb_agg devuelve null cuando una tabla está vacía.
type Rows<T> = T[] | null
export type Snapshot = {
  profile: { name: string; weight_unit: Unit; rest_seconds: number; weekly_goal: number }
  muscle_groups: { id: number; name: string }[]
  exercises: { id: number; name: string; muscle_group_id: number; custom: boolean }[]
  routines: Rows<{ id: string; name: string; cover: number }>
  routine_days: Rows<{ routine_id: string; weekday: number }>
  routine_exercises: Rows<{
    routine_id: string
    exercise_id: number
    target_sets: number
    target_reps: number
  }>
  workouts: Rows<{
    id: string
    routine_id: string | null
    name: string
    workout_date: string
    started_at: string
    duration_seconds: number
    weight_unit: Unit
    status: 'active' | 'completed'
    rest_until: string | null
    notes: string
  }>
  workout_exercises: Rows<{ workout_id: string; exercise_id: number }>
  workout_sets: Rows<{
    workout_id: string
    exercise_id: number
    weight: number | null
    reps: number | null
    completed: boolean
  }>
  body_measurements: Rows<{
    id: string
    measured_on: string
    weight: number
    weight_unit: Unit
    waist_cm: number | null
    arm_cm: number | null
    chest_cm: number | null
  }>
  running_sessions: Rows<{
    id: string
    run_date: string
    distance_km: number
    duration_seconds: number
    notes: string
  }>
}

function related<K, V>(map: Map<K, V>, id: K) {
  const value = map.get(id)
  if (value === undefined)
    throw new Error('La respuesta del diario contiene una referencia desconocida.')
  return value
}

// Las listas llegan ordenadas por posición/serie. Los mapas evitan recorrer todo el historial por ejercicio.
export function decodeJournal(data: Snapshot): Journal {
  const p = data.profile
  const groupNames = new Map(data.muscle_groups.map((g) => [g.id, g.name]))
  const exercises = new Map<number, Exercise>()
  const custom: Exercise[] = []
  const shared: Exercise[] = []
  for (const e of data.exercises) {
    const exercise = { name: e.name, group: related(groupNames, e.muscle_group_id) }
    exercises.set(e.id, exercise)
    if (e.custom) custom.push(exercise)
    else shared.push(exercise)
  }

  const routines = new Map<string, Routine>()
  for (const r of data.routines ?? []) {
    routines.set(r.id, { id: r.id, name: r.name, cover: r.cover, days: [], exercises: [] })
  }
  for (const d of data.routine_days ?? []) related(routines, d.routine_id).days.push(d.weekday)
  for (const t of data.routine_exercises ?? []) {
    related(routines, t.routine_id).exercises.push({
      ...related(exercises, t.exercise_id),
      sets: t.target_sets,
      reps: t.target_reps,
    })
  }

  const entries: Entry[] = []
  let active: Session | null = null
  const sessions = new Map<string, Session>()
  const blocks = new Map<string, Block>()
  for (const w of data.workouts ?? []) {
    const session: Session = {
      kind: 'workout',
      id: w.id,
      name: w.name,
      date: w.workout_date,
      unit: w.weight_unit,
      ...(w.routine_id != null ? { routineId: w.routine_id } : {}),
      start: Date.parse(w.started_at),
      seconds: w.duration_seconds,
      restUntil: w.rest_until ? Date.parse(w.rest_until) : 0,
      notes: w.notes,
      exercises: [],
    }
    sessions.set(w.id, session)
    if (w.status === 'active') active = session
    else entries.push(session)
  }
  for (const x of data.workout_exercises ?? []) {
    const block: Block = { ...related(exercises, x.exercise_id), sets: [] }
    related(sessions, x.workout_id).exercises.push(block)
    blocks.set(x.workout_id + ':' + x.exercise_id, block)
  }
  for (const s of data.workout_sets ?? []) {
    related(blocks, s.workout_id + ':' + s.exercise_id).sets.push({
      weight: String(s.weight ?? ''),
      reps: String(s.reps ?? ''),
      done: s.completed,
    })
  }

  for (const m of data.body_measurements ?? []) {
    entries.push({
      kind: 'measure',
      id: m.id,
      date: m.measured_on,
      unit: m.weight_unit,
      weight: m.weight,
      waist: m.waist_cm ?? undefined,
      arm: m.arm_cm ?? undefined,
      chest: m.chest_cm ?? undefined,
    })
  }
  for (const r of data.running_sessions ?? []) {
    entries.push({
      kind: 'run',
      id: r.id,
      date: r.run_date,
      seconds: r.duration_seconds,
      km: r.distance_km,
      notes: r.notes,
    })
  }
  return {
    plan: {
      profile: { name: p.name, unit: p.weight_unit, rest: p.rest_seconds, goal: p.weekly_goal },
      routines: [...routines.values()],
      custom: custom.reverse(),
      library: { groups: [...groupNames.values()], exercises: shared },
    },
    active,
    entries: entries.sort((a, b) => b.date.localeCompare(a.date)),
  }
}

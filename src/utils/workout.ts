import { addDays, format, parseISO, startOfWeek, differenceInCalendarDays } from 'date-fns'
import { es } from 'date-fns/locale'

export type Unit = 'kg' | 'lb'
export type Exercise = { name: string; group: string }
export type Target = Exercise & { sets: number; reps: number }
export type Routine = {
  id: string
  name: string
  days: number[]
  cover: number // Campo obligatorio del esquema existente de Supabase.
  exercises: Target[]
}
export type Profile = { name: string; unit: Unit; rest: number; goal: number }
export type Plan = {
  profile: Profile
  routines: Routine[]
  custom: Exercise[]
  library?: { groups: string[]; exercises: Exercise[] }
}
export type Lift = { weight: string; reps: string; done: boolean }
export type Block = Exercise & { sets: Lift[] }
export type Session = {
  id: string
  kind: 'workout'
  name: string
  routineId?: string
  date: string
  start: number
  unit: Unit
  exercises: Block[]
  notes: string
  restUntil: number
  seconds: number
}
export type Run = {
  id: string
  kind: 'run'
  date: string
  km: number
  seconds: number
  notes: string
}
export type Measure = {
  id: string
  kind: 'measure'
  date: string
  weight: number
  unit: Unit
  waist?: number
  arm?: number
  chest?: number
}
export type Entry = Session | Run | Measure
export type Journal = { plan: Plan; active: Session | null; entries: Entry[] }

export const days = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
export const groups = [
  'Pecho',
  'Espalda',
  'Piernas',
  'Hombros',
  'Bíceps',
  'Tríceps',
  'Abdomen',
  'Glúteos',
  'Otro',
]
const movements = [
  [
    'Press de banca con barra',
    'Press inclinado con mancuernas',
    'Aperturas en máquina',
    'Flexiones',
    'Press con mancuernas',
    'Cruce de poleas',
  ],
  [
    'Dominadas',
    'Jalón al pecho',
    'Remo con barra',
    'Remo en polea',
    'Pullover en polea',
    'Remo con mancuerna',
  ],
  [
    'Sentadilla con barra',
    'Prensa de piernas',
    'Peso muerto rumano',
    'Extensión de cuádriceps',
    'Curl femoral',
    'Elevación de talones',
    'Zancadas',
    'Sentadilla búlgara',
    'Peso muerto',
  ],
  [
    'Press militar',
    'Elevaciones laterales',
    'Pájaros con mancuernas',
    'Face pull',
    'Elevaciones frontales',
  ],
  ['Curl con barra', 'Curl martillo', 'Curl inclinado', 'Curl predicador'],
  [
    'Fondos en paralelas',
    'Extensión de tríceps en polea',
    'Press francés',
    'Extensión sobre la cabeza',
  ],
  ['Crunch en polea', 'Elevación de piernas', 'Crunch abdominal', 'Giros rusos'],
  ['Hip thrust', 'Patada en polea', 'Puente de glúteos', 'Abducción en máquina'],
]
export const catalog = movements.flatMap((names, i) =>
  names.map((name) => ({ name, group: groups[i] })),
)
export const normalize = (name: string) =>
  name
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
export const dateKey = (day = new Date()) => format(day, 'yyyy-MM-dd')
export const spanish = (date: Date | string, pattern = "d 'de' MMMM") =>
  format(typeof date === 'string' ? parseISO(date) : date, pattern, { locale: es })
export const weekday = (date: string) => (parseISO(date).getDay() + 6) % 7
export function week(day: string) {
  const start = startOfWeek(parseISO(day), { weekStartsOn: 1 })
  return days.map((_, i) => dateKey(addDays(start, i)))
}
export const number = (value: number) => value.toLocaleString('es-CO', { maximumFractionDigits: 2 })
export const clock = (seconds: number) =>
  [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .slice(seconds >= 3600 ? 0 : 1)
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
export const pace = (run: Run) => clock(Math.round(run.seconds / run.km)) + ' min/km'
export const setCount = (r: Routine) => r.exercises.reduce((n, e) => n + e.sets, 0)
export const quantity = (value: number, singular: string) =>
  value + ' ' + (value === 1 ? singular : singular === 'sesión' ? 'sesiones' : singular + 's')
export const convert = (n: number, from: Unit, to: Unit) =>
  from === to ? n : Math.round(n * (to === 'kg' ? 0.45359237 : 1 / 0.45359237) * 100) / 100

export function initialJournal(name = 'Ronald'): Journal {
  const routines = [
    'Pecho y tríceps',
    'Espalda y bíceps',
    'Pierna completa',
    'Hombros y abdomen',
    'Torso',
  ].map((name, i) => ({
    id: 'base-' + i,
    name,
    days: [i],
    cover: i,
    exercises: [
      [0, 1, 2, 30, 31, 32],
      [7, 8, 9, 10, 26, 27],
      [12, 13, 14, 15, 16, 17],
      [21, 22, 23, 24, 34, 35],
      [0, 6, 1, 9, 22, 26],
    ][i].map((index, j) => ({
      ...catalog[index],
      sets: j < 2 ? 4 : 3,
      reps: j === 0 ? 8 : j < 3 ? 10 : 12,
    })),
  }))
  return {
    plan: { profile: { name, unit: 'kg', goal: 5, rest: 90 }, routines, custom: [] },
    active: null,
    entries: [],
  }
}

export function asWorkouts(entries: Entry[]) {
  return entries.filter((item): item is Session => item.kind === 'workout')
}
export function previous(entries: Entry[], name: string, unit: Unit) {
  for (const entry of asWorkouts(entries)) {
    const match = entry.exercises.find((e) => e.name === name)
    if (match)
      return match.sets.map((set) => ({
        ...set,
        weight: String(convert(+set.weight, entry.unit, unit)),
      }))
  }
  return []
}
export function makeBlock(ex: Exercise, entries: Entry[], unit: Unit, sets = 3, reps = 10): Block {
  const last = previous(entries, ex.name, unit)
  return {
    name: ex.name,
    group: ex.group,
    sets: Array.from({ length: sets }, (_, i) => ({
      reps: String(reps),
      weight: last[i]?.weight ?? '',
      done: false,
    })),
  }
}
export function startWorkout(j: Journal, routine?: Routine): Session {
  const { unit } = j.plan.profile
  return {
    id: crypto.randomUUID(),
    kind: 'workout',
    name: routine?.name ?? 'Entrenamiento libre',
    routineId: routine?.id,
    date: dateKey(),
    start: Date.now(),
    unit,
    notes: '',
    restUntil: 0,
    seconds: 0,
    exercises: routine?.exercises.map((e) => makeBlock(e, j.entries, unit, e.sets, e.reps)) ?? [],
  }
}
export function validSet(s: Lift) {
  return (
    s.weight.trim() !== '' &&
    +s.weight >= 0 &&
    +s.weight <= 9999 &&
    +s.reps > 0 &&
    +s.reps <= 999 &&
    Number.isInteger(+s.reps)
  )
}
export function finish(session: Session, now = Date.now()): Session {
  const exercises = session.exercises
    .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done && validSet(s)) }))
    .filter((e) => e.sets.length)
  if (!exercises.length) throw new Error('Completa al menos una serie.')
  return {
    ...session,
    exercises,
    seconds: Math.max(1, Math.floor((now - session.start) / 1000)),
    restUntil: 0,
  }
}
export const completed = (s: Session) =>
  s.exercises.flatMap((e) => e.sets).filter((set) => set.done)
export function volume(s: Session, unit = s.unit) {
  return convert(
    completed(s).reduce((sum, set) => sum + Number(set.weight) * Number(set.reps), 0),
    s.unit,
    unit,
  )
}
export function streak(entries: Entry[], today: string) {
  const dates = [...new Set(asWorkouts(entries).map((e) => e.date))].sort().reverse()
  if (!dates.length || differenceInCalendarDays(parseISO(today), parseISO(dates[0])) > 1) return 0
  let count = 1
  while (
    count < dates.length &&
    differenceInCalendarDays(parseISO(dates[count - 1]), parseISO(dates[count])) === 1
  )
    count++
  return count
}

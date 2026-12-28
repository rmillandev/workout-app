import { useState } from 'react'
import { Link } from 'react-router-dom'
import { addDays, parseISO } from 'date-fns'
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Dumbbell,
  Footprints,
  Layers3,
  Play,
  Plus,
  Scale,
  Zap,
} from 'lucide-react'
import {
  asWorkouts,
  completed,
  dateKey,
  days,
  quantity,
  setCount,
  spanish,
  week,
  weekday,
} from '../utils/workout'
import { useJournal } from '../stores/journal'
import { show } from '../stores/overlay'
import { IconButton } from '../components/UI'
import { useStart } from '../features/useStart'
import RoutineCard from '../components/RoutineCard'

export default function Home({ today }: { today: string }) {
  const {
    plan: { routines, profile },
    entries,
    active,
  } = useJournal((s) => s.journal)
  const [selection, select] = useState<string>()
  const [chosen, choose] = useState<string>()
  const selected = selection ?? today
  const dates = week(selected)
  const workouts = asWorkouts(entries)
  const weekly = workouts.filter((w) => dates.includes(w.date))
  const planned = routines.filter((r) => r.days.includes(weekday(selected)))
  const routine = planned.find((r) => r.id === chosen) ?? planned[0]
  const done = routine && weekly.find((w) => w.date === selected && w.routineId === routine.id)
  const start = useStart()
  const total = routine ? setCount(routine) : 0
  const day = selected === today ? 'hoy' : days[weekday(selected)].toLowerCase()
  const dayText = day === 'hoy' ? 'de hoy' : 'del ' + day
  const month = spanish(selected, 'MMMM yyyy')
  return (
    <>
      <div className="welcome flex items-center justify-between">
        <h1>
          Hola, {profile.name}
          <span className="accent">.</span>
        </h1>
        <button className="date" onClick={() => select(undefined)} title="Volver a hoy">
          <CalendarDays size={18} />
          <span>{spanish(today, "EEEE, d 'de' MMMM")}</span>
        </button>
      </div>
      <div className="dashboard">
        <section className="hero panel">
          <div className="eyebrow">
            <Zap fill="currentColor" size={17} />{' '}
            {active
              ? 'Entrenamiento en curso'
              : done
                ? 'Sesión completada'
                : 'Entrenamiento ' + dayText}
          </div>
          <h2>{active?.name ?? routine?.name ?? 'Día de descanso'}</h2>
          {!active && planned.length > 1 && (
            <select
              className="mb-4 max-w-72"
              aria-label="Rutinas del día"
              value={routine.id}
              onChange={(e) => choose(e.target.value)}
            >
              {planned.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          )}
          {active ? (
            <div className="metadata">
              <span>
                <Dumbbell />
                {quantity(active.exercises.length, 'ejercicio')}
              </span>
              <span>
                <Check />
                {completed(active).length} series listas
              </span>
            </div>
          ) : routine ? (
            <div className="metadata">
              <span>
                <Dumbbell />
                {quantity(routine.exercises.length, 'ejercicio')}
              </span>
              <span>
                <Layers3 />
                {quantity(total, 'serie')}
              </span>
              <span>
                <Clock3 />~{Math.max(5, Math.round((total * 2.75) / 5) * 5)} min
              </span>
            </div>
          ) : (
            <p>Sin rutina asignada para {day === 'hoy' ? 'hoy' : 'el ' + day}.</p>
          )}
          <div className="hero-actions flex items-center gap-3">
            {active ? (
              <Link to="/entrenar" className="btn">
                <Play size={17} fill="currentColor" />
                Continuar sesión
              </Link>
            ) : done ? (
              <button className="btn" onClick={() => show({ entry: done })}>
                <Check size={19} />
                Ver resumen
              </button>
            ) : (
              <button className="btn" onClick={() => start(routine)}>
                <Play size={17} fill="currentColor" />
                {routine
                  ? selected === today
                    ? 'Iniciar entrenamiento'
                    : 'Entrenar hoy'
                  : 'Entrenamiento libre'}
              </button>
            )}
            {!active &&
              (routine ? (
                <button className="btn outlined" onClick={() => show({ routine })}>
                  Ver rutina
                </button>
              ) : (
                <Link to="/rutinas" className="btn outlined">
                  Mis rutinas
                </Link>
              ))}
          </div>
        </section>
        <section className="week panel">
          <div className="flex items-center justify-between">
            <h2>Mi semana</h2>
            <div className="arrows flex">
              <IconButton
                icon={ChevronLeft}
                onClick={() => select(dateKey(addDays(parseISO(selected), -7)))}
                label="Semana anterior"
              />
              <IconButton
                icon={ChevronRight}
                onClick={() => select(dateKey(addDays(parseISO(selected), 7)))}
                label="Semana siguiente"
              />
            </div>
          </div>
          <p className="month">{month}</p>
          <div className="weekdays">
            {dates.map((date, i) => {
              const trained = weekly.some((w) => w.date === date)
              const planned = routines.some((r) => r.days.includes(i))
              return (
                <button
                  key={date}
                  aria-pressed={date === selected}
                  aria-current={date === today ? 'date' : undefined}
                  aria-label={
                    spanish(date, 'EEEE d MMMM') +
                    (trained ? ', entrenado' : planned ? ', programado' : ', descanso')
                  }
                  onClick={() => select(date)}
                >
                  <span>{days[i].slice(0, 3)}</span>
                  <strong>{spanish(date, 'd')}</strong>
                  {trained ? <Check size={13} /> : <i className={planned ? 'scheduled' : ''} />}
                </button>
              )
            })}
          </div>
          <div className="goal">
            <div className="flex justify-between">
              <strong>Meta semanal</strong>
              <span>
                <b>{weekly.length}</b> / {quantity(profile.goal, 'sesión')}
              </span>
            </div>
            <progress
              value={Math.min(weekly.length, profile.goal)}
              max={profile.goal}
              aria-label="Meta semanal"
            />
          </div>
        </section>
        <section className="my-routines">
          <div className="flex items-center justify-between">
            <h2>Mis rutinas</h2>
            <Link className="text-btn" to="/rutinas">
              Ver todas <ArrowRight size={17} />
            </Link>
          </div>
          {routines.length ? (
            <div className="cards">
              {routines.slice(0, 3).map((r) => (
                <RoutineCard key={r.id} routine={r} />
              ))}
            </div>
          ) : (
            <button className="btn" onClick={() => show('new')}>
              <Plus />
              Crear rutina
            </button>
          )}
        </section>
        <section className="quick">
          <h2>Accesos rápidos</h2>
          <div className="panel">
            <button onClick={() => start()}>
              <span>
                <Plus />
              </span>
              Entrenamiento libre
              <ChevronRight />
            </button>
            <button onClick={() => show('run')}>
              <span>
                <Footprints />
              </span>
              Registrar trote
              <ChevronRight />
            </button>
            <button onClick={() => show('measure')}>
              <span>
                <Scale />
              </span>
              Registrar medidas
              <ChevronRight />
            </button>
          </div>
        </section>
      </div>
    </>
  )
}

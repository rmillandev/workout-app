import { useState } from 'react'
import { ChartNoAxesCombined } from 'lucide-react'
import {
  CartesianGrid,
  LineChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import SectionTabs from '../components/SectionTabs'
import { Empty, Heading } from '../components/UI'
import { useJournal } from '../stores/journal'
import { asWorkouts, convert, number, quantity, spanish, streak, volume } from '../utils/workout'

export default function Progress({ today }: { today: string }) {
  const {
    entries,
    plan: {
      profile: { unit },
    },
  } = useJournal((s) => s.journal)
  const [tab, select] = useState('Fuerza')
  const workouts = asWorkouts(entries)
  const names = [...new Set(workouts.flatMap((w) => w.exercises.map((e) => e.name)))]
  const [chosen, pick] = useState('')
  const exercise = names.includes(chosen) ? chosen : names[0]
  const points = entries.flatMap((e) => {
    const date = spanish(e.date, 'd MMM yy')
    if (tab === 'Peso' && e.kind === 'measure')
      return [{ date, value: convert(e.weight, e.unit, unit) }]
    if (tab === 'Trote' && e.kind === 'run') return [{ date, value: e.km }]
    if (e.kind !== 'workout') return []
    if (tab === 'Volumen') return [{ date, value: volume(e, unit) }]
    const block = e.exercises.find((b) => b.name === exercise)
    if (tab === 'Fuerza' && block)
      return [
        { date, value: convert(Math.max(...block.sets.map((set) => +set.weight)), e.unit, unit) },
      ]
    return []
  })
  const label =
    tab === 'Fuerza'
      ? 'Peso máximo por sesión'
      : tab === 'Peso'
        ? 'Peso corporal'
        : tab === 'Trote'
          ? 'Distancia por trote'
          : 'Volumen por sesión'
  const suffix = tab === 'Trote' ? 'km' : unit
  return (
    <>
      <Heading title="Progreso" />
      <div className="metrics">
        <div className="panel">
          <p>Sesiones de gimnasio</p>
          <h2>{workouts.length}</h2>
        </div>
        <div className="panel">
          <p>Racha de gimnasio</p>
          <h2>{quantity(streak(entries, today), 'día')}</h2>
        </div>
        <div className="panel">
          <p>Volumen acumulado</p>
          <h2>
            {number(workouts.reduce((n, w) => n + volume(w, unit), 0))} {unit}
          </h2>
        </div>
      </div>
      <SectionTabs section={tab} select={select} options={['Fuerza', 'Volumen', 'Peso', 'Trote']} />
      {!points.length ? (
        <Empty icon={ChartNoAxesCombined} title="Todavía no hay datos">
          {tab === 'Trote'
            ? 'Registra un trote desde Inicio.'
            : tab === 'Peso'
              ? 'Registra tus medidas desde Inicio.'
              : 'Finaliza una sesión para ver tu progreso.'}
        </Empty>
      ) : (
        <section className="chart panel">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <h2>
              {label} ({suffix})
            </h2>
            {tab === 'Fuerza' && (
              <select
                aria-label="Ejercicio"
                value={exercise}
                onChange={(e) => pick(e.target.value)}
              >
                {names.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            )}
          </div>
          <div className="summary">
            Último {number(points[0].value)} {suffix} · Máximo{' '}
            {number(Math.max(...points.map((p) => p.value)))} {suffix}
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart
              data={points.slice(0, 30).reverse()}
              margin={{ right: 16, top: 12, bottom: 8 }}
            >
              <CartesianGrid vertical={false} stroke="var(--line)" />
              <XAxis dataKey="date" tick={{ fill: 'var(--muted)', fontSize: 12 }} minTickGap={22} />
              <YAxis tick={{ fill: 'var(--muted)', fontSize: 12 }} width={48} />
              <Tooltip contentStyle={{ background: 'var(--panel)', borderColor: 'var(--line)' }} />
              <Line
                type="linear"
                name={label}
                dataKey="value"
                stroke="var(--accent)"
                strokeWidth={3}
                unit={' ' + suffix}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
          <details>
            <summary>Ver todos los valores</summary>
            {points.map((p, i) => (
              <div className="row justify-between" key={i}>
                <span>{p.date}</span>
                <b>
                  {number(p.value)} {suffix}
                </b>
              </div>
            ))}
          </details>
        </section>
      )}
    </>
  )
}

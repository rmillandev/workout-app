import { useState } from 'react'
import { addMonths, getDaysInMonth, parseISO, startOfMonth, isSameMonth } from 'date-fns'
import { CalendarDays, ChevronRight, Dumbbell, Footprints, Scale } from 'lucide-react'
import { useJournal } from '../stores/journal'
import { show } from '../stores/overlay'
import { Empty, Heading, SwitchDate } from '../components/UI'
import { clock, dateKey, days, number, spanish, volume, weekday } from '../utils/workout'

export default function History() {
  const entries = useJournal((s) => s.journal.entries)
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const [selected, select] = useState('')
  const dates = Array.from({ length: getDaysInMonth(month) }, (_, i) =>
    dateKey(new Date(month.getFullYear(), month.getMonth(), i + 1)),
  )
  const monthly = entries.filter((e) => isSameMonth(parseISO(e.date), month))
  const list = monthly.filter((e) => !selected || e.date === selected)
  return (
    <>
      <Heading title="Historial" />
      <div className="history-grid">
        <div className="panel calendar">
          <SwitchDate
            label={spanish(month, 'MMMM yyyy')}
            step={(n) => {
              setMonth(addMonths(month, n))
              select('')
            }}
          />
          <div className="month-grid">
            {days.map((day) => (
              <span key={day}>{day.slice(0, 2)}</span>
            ))}
            {dates.map((d, i) => (
              <button
                key={d}
                style={!i ? { gridColumnStart: weekday(d) + 1 } : undefined}
                aria-label={spanish(d)}
                aria-pressed={selected === d}
                aria-current={d === dateKey() ? 'date' : undefined}
                onClick={() => select(selected === d ? '' : d)}
              >
                {i + 1}
                {monthly.some((e) => e.date === d) && <i />}
              </button>
            ))}
          </div>
        </div>
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2>{selected ? spanish(selected) : 'Actividad del mes'}</h2>
            {selected && (
              <button className="text-btn" onClick={() => select('')}>
                Ver mes
              </button>
            )}
          </div>
          <div className="list">
            {list.map((e) => (
              <button key={e.id} className="panel row" onClick={() => show({ entry: e })}>
                <span className="tile">
                  {e.kind === 'run' ? (
                    <Footprints />
                  ) : e.kind === 'workout' ? (
                    <Dumbbell />
                  ) : (
                    <Scale />
                  )}
                </span>
                <div className="grow">
                  <strong>
                    {e.kind === 'workout' ? e.name : e.kind === 'run' ? 'Trote' : 'Medidas'}
                  </strong>
                  <small>
                    {spanish(e.date, 'd MMM')} ·{' '}
                    {e.kind === 'workout'
                      ? clock(e.seconds) + ' · ' + number(volume(e)) + ' ' + e.unit
                      : e.kind === 'run'
                        ? number(e.km) + ' km · ' + clock(e.seconds)
                        : number(e.weight) + ' ' + e.unit}
                  </small>
                </div>
                <ChevronRight size={18} />
              </button>
            ))}
            {!list.length && (
              <Empty title="Sin registros" icon={CalendarDays}>
                Aquí aparecerán tus entrenamientos, trotes y medidas.
              </Empty>
            )}
          </div>
        </section>
      </div>
    </>
  )
}

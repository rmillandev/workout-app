import { ChevronRight } from 'lucide-react'
import { days, quantity, setCount, type Routine } from '../utils/workout'
import { show } from '../stores/overlay'

export default function RoutineCard({ routine: r }: { routine: Routine }) {
  return (
    <button className="routine-card" onClick={() => show({ routine: r })}>
      <img src={'/images/' + r.cover + '.webp'} alt="" />
      <span className="day-badge">
        {r.days.length === 1
          ? days[r.days[0]]
          : r.days.map((day) => days[day].slice(0, 2)).join(' · ') || 'Flexible'}
      </span>
      <span className="card-copy">
        <strong>{r.name}</strong>
        <span>
          {quantity(r.exercises.length, 'ejercicio')} · {quantity(setCount(r), 'serie')}
        </span>
      </span>
      <ChevronRight size={19} />
    </button>
  )
}

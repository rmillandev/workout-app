import { useState } from 'react'
import { ArrowDown, ArrowUp, Check, Copy, Pencil, Play, Plus, Trash2, X } from 'lucide-react'
import { days, type Routine } from '../utils/workout'
import { updatePlan, useJournal } from '../stores/journal'
import { close, show } from '../stores/overlay'
import RoutineCard from '../components/RoutineCard'
import { Confirm, Empty, Heading, IconButton, Modal } from '../components/UI'
import { useStart } from '../features/useStart'
import Exercises from './Exercises'

export default function Routines() {
  const routines = useJournal((s) => s.journal.plan.routines)
  return (
    <>
      <Heading title="Mis rutinas">
        <button className="btn" onClick={() => show('new')}>
          <Plus size={19} />
          Nueva<span className="optional"> rutina</span>
        </button>
      </Heading>
      <div className="cards">
        {routines.map((r) => (
          <RoutineCard key={r.id} routine={r} />
        ))}
      </div>
      {!routines.length && (
        <Empty title="Crea tu primera rutina" icon={Plus}>
          Elige tus ejercicios y asigna los días en que quieres entrenar.
        </Empty>
      )}
    </>
  )
}
export function RoutineDetail({ routine: r }: { routine: Routine }) {
  const routines = useJournal((s) => s.journal.plan.routines)
  const [deleting, setDeleting] = useState(false)
  const start = useStart()
  return (
    <Modal title={r.name} close={close}>
      <div className="flex items-center justify-between gap-2">
        <p>{r.days.map((i) => days[i]).join(', ') || 'Sin día fijo'}</p>
        <div className="flex">
          <IconButton label="Editar rutina" icon={Pencil} onClick={() => show({ edit: r })} />
          <IconButton
            label="Duplicar rutina"
            icon={Copy}
            onClick={() =>
              show({
                edit: {
                  ...r,
                  id: crypto.randomUUID(),
                  days: [],
                  name: (r.name + ' (copia)').slice(0, 48),
                },
              })
            }
          />
          <IconButton label="Eliminar rutina" icon={Trash2} onClick={() => setDeleting(true)} />
        </div>
      </div>
      <div className="list my-4">
        {r.exercises.map((ex) => (
          <div key={ex.name} className="row">
            <div className="grow">
              <strong>{ex.name}</strong>
              <small>{ex.group}</small>
            </div>
            <b className="accent">
              {ex.sets} × {ex.reps}
            </b>
          </div>
        ))}
      </div>
      <button className="btn w-full" onClick={() => start(r)}>
        <Play size={17} fill="currentColor" />
        Iniciar entrenamiento
      </button>
      {deleting && (
        <Confirm
          close={() => setDeleting(false)}
          title="¿Eliminar rutina?"
          text="El historial y el entrenamiento en curso se conservarán."
          yes={() => {
            updatePlan({ routines: routines.filter((item) => item.id !== r.id) })
            close()
          }}
        />
      )}
    </Modal>
  )
}

export function RoutineEditor({ routine }: { routine?: Routine }) {
  const routines = useJournal((s) => s.journal.plan.routines)
  const [draft, setDraft] = useState<Routine>(
    () => routine ?? { name: '', id: crypto.randomUUID(), cover: 4, days: [], exercises: [] },
  )
  const [picking, pick] = useState(false)
  const [discard, ask] = useState(false)
  const [error, setError] = useState('')
  const exists = routines.some((r) => r.id === draft.id)
  const change = (patch: Partial<Routine>) => {
    setDraft({ ...draft, ...patch })
    setError('')
  }
  const leave = () =>
    draft === routine || (!routine && !draft.name && !draft.exercises.length && !draft.days.length)
      ? close()
      : ask(true)
  function move(i: number, delta: number) {
    const exercises = [...draft.exercises]
    const [item] = exercises.splice(i, 1)
    exercises.splice(i + delta, 0, item)
    change({ exercises })
  }
  return (
    <Modal title={exists ? 'Editar rutina' : 'Nueva rutina'} close={leave}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (!draft.name.trim() || !draft.exercises.length) {
            setError('Agrega un nombre y al menos un ejercicio.')
            return
          }
          const saved = { ...draft, name: draft.name.trim() }
          updatePlan({
            routines: exists
              ? routines.map((r) => (r.id === saved.id ? saved : r))
              : [saved, ...routines],
          })
          show({ routine: saved })
        }}
      >
        <label>
          Nombre de la rutina
          <input
            required
            maxLength={48}
            value={draft.name}
            placeholder="Ej. Tren superior"
            onChange={(e) => change({ name: e.target.value })}
          />
        </label>
        <fieldset>
          <legend>Portada</legend>
          <div className="covers">
            {['Pecho', 'Espalda', 'Piernas', 'Hombros', 'Barra', 'Bíceps'].map((name, i) => (
              <button
                key={i}
                type="button"
                aria-label={name}
                aria-pressed={draft.cover === i}
                onClick={() => change({ cover: i })}
              >
                <img src={'/images/' + i + '.webp'} alt="" />
                {draft.cover === i && <Check size={17} />}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Días de entrenamiento</legend>
          <div className="day-choices">
            {days.map((day, i) => (
              <button
                key={i}
                type="button"
                aria-label={day}
                aria-pressed={draft.days.includes(i)}
                onClick={() =>
                  change({
                    days: draft.days.includes(i)
                      ? draft.days.filter((d) => d !== i)
                      : [...draft.days, i].sort(),
                  })
                }
              >
                {day.slice(0, 2)}
              </button>
            ))}
          </div>
          <small>Sin selección, la rutina queda disponible para cualquier día.</small>
        </fieldset>
        <h3>Ejercicios</h3>
        {draft.exercises.map((ex, i) => (
          <div className="target" key={ex.name}>
            <div className="flex items-center">
              <strong className="grow">{ex.name}</strong>
              <IconButton
                icon={ArrowUp}
                label={'Subir ' + ex.name}
                disabled={!i}
                onClick={() => move(i, -1)}
              />
              <IconButton
                icon={ArrowDown}
                label={'Bajar ' + ex.name}
                disabled={i === draft.exercises.length - 1}
                onClick={() => move(i, 1)}
              />
              <IconButton
                icon={X}
                label={'Quitar ' + ex.name}
                onClick={() => change({ exercises: draft.exercises.filter((e) => e !== ex) })}
              />
            </div>
            <div className="pair">
              {(['sets', 'reps'] as const).map((k) => (
                <label key={k}>
                  {k === 'sets' ? 'Series' : 'Repeticiones'}
                  <input
                    type="number"
                    min="1"
                    max={k === 'sets' ? 30 : 999}
                    inputMode="numeric"
                    required
                    value={ex[k] || ''}
                    onChange={(e) =>
                      change({
                        exercises: draft.exercises.map((item) =>
                          item === ex ? { ...item, [k]: Number(e.target.value) } : item,
                        ),
                      })
                    }
                  />
                </label>
              ))}
            </div>
          </div>
        ))}
        <button type="button" className="btn secondary" onClick={() => pick(true)}>
          <Plus size={18} />
          Agregar ejercicio
        </button>
        {error && <p role="alert">{error}</p>}
        <button className="btn">Guardar rutina</button>
      </form>
      {picking && (
        <Modal title="Agregar ejercicio" close={() => pick(false)}>
          <Exercises
            exclude={draft.exercises.map((e) => e.name)}
            pick={(ex) => {
              change({ exercises: [...draft.exercises, { ...ex, sets: 3, reps: 10 }] })
              pick(false)
            }}
          />
        </Modal>
      )}
      {discard && (
        <Confirm
          title="¿Descartar cambios?"
          text="Los cambios de esta rutina aún no se han guardado."
          action="Descartar"
          close={() => ask(false)}
          yes={close}
        />
      )}
    </Modal>
  )
}

import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Check, Clock3, Minus, Plus, Timer, Trash2, X } from 'lucide-react'
import { addEntry, updateSession, useJournal } from '../stores/journal'
import { show } from '../stores/overlay'
import {
  clock,
  completed,
  finish,
  makeBlock,
  previous,
  validSet,
  type Block,
  type Lift,
  type Session,
} from '../utils/workout'
import { Confirm, IconButton, Modal } from '../components/UI'
import Exercises from './Exercises'

function Stopwatch({ session }: { session: Session }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(timer)
  }, [])
  const rest = Math.ceil((session.restUntil - now) / 1000)
  return (
    <div className="stopwatch">
      <span>
        <Clock3 size={18} />
        {clock(Math.max(0, Math.floor((now - session.start) / 1000)))}
      </span>
      {rest > 0 && (
        <div className="flex items-center gap-1">
          <span>
            <Timer size={18} />
            Descanso {clock(rest)}
          </span>
          <button
            className="icon-btn"
            onClick={() => updateSession({ ...session, restUntil: session.restUntil + 15000 })}
          >
            +15s
          </button>
          <IconButton
            label="Omitir descanso"
            icon={X}
            onClick={() => updateSession({ ...session, restUntil: 0 })}
          />
        </div>
      )}
      {rest <= 0 && session.restUntil > 0 && (
        <strong role="status" className="accent">
          Fin del descanso
        </strong>
      )}
    </div>
  )
}
export default function Training() {
  const {
    active: s,
    entries,
    plan: { profile },
  } = useJournal((state) => state.journal)
  const [picking, pick] = useState(false)
  const [confirm, setConfirm] = useState<'finish' | 'discard' | Block | null>(null)
  const [error, fail] = useState('')
  if (!s) return <Navigate to={confirm === 'finish' ? '/historial' : '/'} replace />
  const count = completed(s).length
  const total = s.exercises.flatMap((e) => e.sets).length
  const change = (patch: Partial<Session>) => {
    fail('')
    updateSession({ ...s, ...patch })
  }
  const changeSets = (exercise: Block, sets: Lift[], timer?: number) =>
    change({
      exercises: s.exercises.map((e) => (e === exercise ? { ...e, sets } : e)),
      ...(timer !== undefined ? { restUntil: timer } : {}),
    })
  return (
    <div className="narrow">
      <div className="flex items-center justify-between">
        <h1>{s.name}</h1>
        <IconButton
          icon={Trash2}
          label="Descartar entrenamiento"
          onClick={() => setConfirm('discard')}
        />
      </div>
      <p className="mt-2">
        {count} de {total} series completadas
      </p>
      <Stopwatch key={s.restUntil} session={s} />
      {s.exercises.map((ex) => {
        const last = previous(entries, ex.name, s.unit)
        return (
          <section key={ex.name} className="panel exercise">
            <div className="flex items-center justify-between">
              <h3>{ex.name}</h3>
              <IconButton label={'Quitar ' + ex.name} icon={X} onClick={() => setConfirm(ex)} />
            </div>
            <div className="set-grid">
              <span>Serie</span>
              <span>Anterior</span>
              <span>Peso ({s.unit})</span>
              <span>Reps</span>
              <span>Listo</span>
            </div>
            {ex.sets.map((set, i) => {
              const id = ex.name + ' ' + (i + 1)
              const edit = (patch: Partial<Lift>, timer?: number) =>
                changeSets(
                  ex,
                  ex.sets.map((item) => (item === set ? { ...item, ...patch } : item)),
                  timer,
                )
              return (
                <div key={i}>
                  <div className={'set-grid ' + (set.done ? 'done' : '')}>
                    <strong>{i + 1}</strong>
                    <small>{last[i] ? last[i].weight + ' × ' + last[i].reps : '—'}</small>
                    {(['weight', 'reps'] as const).map((key) => (
                      <input
                        key={key}
                        aria-label={(key === 'weight' ? 'Peso ' : 'Repeticiones ') + id}
                        type="number"
                        inputMode={key === 'weight' ? 'decimal' : 'numeric'}
                        min={key === 'weight' ? 0 : 1}
                        step={key === 'weight' ? 'any' : 1}
                        placeholder="—"
                        disabled={set.done}
                        value={set[key]}
                        onChange={(e) => edit({ [key]: e.target.value })}
                      />
                    ))}
                    <button
                      aria-pressed={set.done}
                      aria-label={'Completar serie ' + (i + 1) + ' de ' + ex.name}
                      onClick={() => {
                        if (!validSet(set)) {
                          fail(id)
                          return
                        }
                        edit(
                          { done: !set.done },
                          !set.done && profile.rest && count + 1 < total
                            ? Date.now() + profile.rest * 1000
                            : 0,
                        )
                      }}
                    >
                      <Check size={19} />
                    </button>
                  </div>
                  {error === id && (
                    <p role="alert">Indica el peso (0 si es corporal) y de 1 a 999 repeticiones.</p>
                  )}
                </div>
              )
            })}
            <div className="flex justify-between">
              <button
                className="text-btn"
                disabled={ex.sets.length >= 30}
                onClick={() => changeSets(ex, [...ex.sets, { ...ex.sets.at(-1)!, done: false }])}
              >
                <Plus size={16} />
                Agregar serie
              </button>
              <IconButton
                icon={Minus}
                label="Quitar última serie"
                disabled={ex.sets.length <= 1 || ex.sets.at(-1)?.done}
                onClick={() => changeSets(ex, ex.sets.slice(0, -1))}
              />
            </div>
          </section>
        )
      })}
      <button className="btn secondary w-full" onClick={() => pick(true)}>
        <Plus size={18} />
        Agregar ejercicio
      </button>
      <label className="my-5">
        Notas
        <textarea
          maxLength={1500}
          value={s.notes}
          placeholder="¿Cómo te fue hoy?"
          onChange={(e) => change({ notes: e.target.value })}
        />
      </label>
      <button className="btn w-full" disabled={!count} onClick={() => setConfirm('finish')}>
        Finalizar entrenamiento
      </button>
      {picking && (
        <Modal title="Agregar ejercicio" close={() => pick(false)}>
          <Exercises
            exclude={s.exercises.map((e) => e.name)}
            pick={(ex) => {
              change({ exercises: [...s.exercises, makeBlock(ex, entries, s.unit)] })
              pick(false)
            }}
          />
        </Modal>
      )}
      {confirm === 'discard' && (
        <Confirm
          title="¿Descartar entrenamiento?"
          text="Se perderán los datos de esta sesión."
          action="Descartar"
          close={() => setConfirm(null)}
          yes={() => updateSession(null)}
        />
      )}
      {confirm === 'finish' && (
        <Confirm
          title="¿Finalizar entrenamiento?"
          text={
            'Guardarás ' +
            count +
            ' de ' +
            total +
            ' series. Las series sin marcar quedarán fuera del historial.'
          }
          action="Guardar"
          danger={false}
          close={() => setConfirm(null)}
          yes={() => {
            const entry = finish(s)
            addEntry(entry, true)
            show({ entry })
          }}
        />
      )}
      {typeof confirm === 'object' && confirm && (
        <Confirm
          title={'¿Quitar ' + confirm.name + '?'}
          text="Se quitarán sus series solo de esta sesión."
          action="Quitar"
          close={() => setConfirm(null)}
          yes={() => {
            change({ exercises: s.exercises.filter((e) => e !== confirm) })
            setConfirm(null)
          }}
        />
      )}
    </div>
  )
}

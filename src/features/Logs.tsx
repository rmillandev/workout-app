import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { addEntry, removeEntry, useJournal } from '../stores/journal'
import { show, close } from '../stores/overlay'
import { Confirm, Modal } from '../components/UI'
import {
  clock,
  completed,
  dateKey,
  number,
  pace,
  quantity,
  spanish,
  volume,
  type Entry,
} from '../utils/workout'

export function LogForm({ kind }: { kind: 'run' | 'measure' }) {
  const unit = useJournal((s) => s.journal.plan.profile.unit)
  const running = kind === 'run'
  const [error, setError] = useState('')
  return (
    <Modal title={running ? 'Registrar trote' : 'Registrar medidas'} close={close}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          const form = new FormData(event.currentTarget)
          const val = (key: string) => Number(form.get(key))
          const base = { id: crypto.randomUUID(), date: String(form.get('date')) }
          const seconds = val('minutes') * 60 + val('seconds')
          if (running && !seconds) {
            setError('Indica la duración del trote.')
            return
          }
          const entry: Entry = running
            ? {
                ...base,
                kind: 'run',
                km: val('km'),
                seconds,
                notes: String(form.get('notes')).trim(),
              }
            : {
                ...base,
                kind: 'measure',
                unit,
                weight: val('weight'),
                waist: val('waist') || undefined,
                arm: val('arm') || undefined,
                chest: val('chest') || undefined,
              }
          addEntry(entry)
          show({ entry })
        }}
      >
        <label>
          Fecha
          <input name="date" type="date" defaultValue={dateKey()} max={dateKey()} required />
        </label>
        {running ? (
          <>
            <label>
              Distancia (km)
              <input
                name="km"
                type="number"
                min="0.01"
                max="999"
                step="0.01"
                required
                inputMode="decimal"
              />
            </label>
            <div className="pair">
              <label>
                Minutos
                <input
                  required
                  name="minutes"
                  type="number"
                  min="0"
                  max="9999"
                  inputMode="numeric"
                />
              </label>
              <label>
                Segundos
                <input
                  name="seconds"
                  type="number"
                  defaultValue="0"
                  min="0"
                  max="59"
                  inputMode="numeric"
                />
              </label>
            </div>
            <label>
              Notas
              <textarea name="notes" placeholder="Ruta o enlace de Strava" maxLength={500} />
            </label>
            <small>Registro manual, independiente de tu meta de gimnasio.</small>
          </>
        ) : (
          <>
            <label>
              Peso corporal ({unit})
              <input
                name="weight"
                type="number"
                min="0.01"
                max="1500"
                step="0.01"
                required
                inputMode="decimal"
              />
            </label>
            <small>Medidas opcionales</small>
            {Object.entries({ waist: 'Cintura', arm: 'Brazo', chest: 'Pecho' }).map(
              ([id, name]) => (
                <label key={id}>
                  {name} (cm)
                  <input
                    type="number"
                    name={id}
                    min="0.1"
                    max="500"
                    step="0.1"
                    inputMode="decimal"
                  />
                </label>
              ),
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="btn">Guardar {running ? 'trote' : 'medidas'}</button>
      </form>
    </Modal>
  )
}
export function EntryDetail({ entry: e }: { entry: Entry }) {
  const [deleting, ask] = useState(false)
  return (
    <Modal
      title={e.kind === 'workout' ? e.name : e.kind === 'run' ? 'Trote' : 'Medidas corporales'}
      close={close}
    >
      <p>{spanish(e.date, "EEEE d 'de' MMMM 'de' yyyy")}</p>
      {e.kind === 'workout' ? (
        <>
          <div className="summary">
            {clock(e.seconds)} · {quantity(completed(e).length, 'serie')} · {number(volume(e))}{' '}
            {e.unit}
          </div>
          <div className="list">
            {e.exercises.map((ex) => (
              <div className="row" key={ex.name}>
                <div>
                  <strong>{ex.name}</strong>
                  <small>
                    {ex.sets
                      .map((s) => number(+s.weight) + ' ' + e.unit + ' × ' + s.reps)
                      .join('  ·  ')}
                  </small>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : e.kind === 'run' ? (
        <div className="summary">
          {number(e.km)} km · {clock(e.seconds)} · {pace(e)}
        </div>
      ) : (
        <div className="summary">
          <div>
            {number(e.weight)} {e.unit}
          </div>
          {e.waist && <p>Cintura {e.waist} cm</p>}
          {e.arm && <p>Brazo {e.arm} cm</p>}
          {e.chest && <p>Pecho {e.chest} cm</p>}
        </div>
      )}
      {e.kind !== 'measure' && e.notes && <p className="my-4 whitespace-pre-wrap">{e.notes}</p>}
      <div className="actions">
        <button className="text-btn red" onClick={() => ask(true)}>
          <Trash2 size={17} />
          Eliminar
        </button>
        <button className="btn" onClick={close}>
          Listo
        </button>
      </div>
      {deleting && (
        <Confirm
          title="¿Eliminar registro?"
          text="Esta acción también actualizará tu progreso."
          yes={() => {
            removeEntry(e.id)
            close()
          }}
          close={() => ask(false)}
        />
      )}
    </Modal>
  )
}

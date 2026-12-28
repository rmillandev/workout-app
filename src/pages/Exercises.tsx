import { useState } from 'react'
import { Dumbbell, Plus, Search } from 'lucide-react'
import { catalog, groups as localGroups, normalize, type Exercise } from '../utils/workout'
import { useJournal, updatePlan } from '../stores/journal'
import { Heading, Modal } from '../components/UI'

export default function Exercises({
  pick,
  exclude = [],
}: {
  pick?: (e: Exercise) => void
  exclude?: string[]
}) {
  const { custom, library } = useJournal((s) => s.journal.plan)
  const groups = library?.groups ?? localGroups
  const [search, setSearch] = useState('')
  const [group, setGroup] = useState('')
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')
  const all = [...custom, ...(library?.exercises ?? catalog)]
  const matches = all.filter(
    (e) =>
      (!group || e.group === group) &&
      normalize(e.name).includes(normalize(search)) &&
      !exclude.includes(e.name),
  )
  const create = (
    <button
      className="btn"
      onClick={() => {
        setError('')
        setAdding(true)
      }}
    >
      <Plus size={18} />
      Nuevo<span className="optional"> ejercicio</span>
    </button>
  )
  return (
    <>
      {!pick && <Heading title="Ejercicios">{create}</Heading>}
      <div className="filters">
        <label className="search">
          <Search size={18} />
          <input
            type="search"
            placeholder="Buscar ejercicio"
            aria-label="Buscar ejercicio"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <select
          value={group}
          aria-label="Filtrar por grupo muscular"
          onChange={(e) => setGroup(e.target.value)}
        >
          <option value="">Todos los grupos</option>
          {groups.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
      </div>
      {pick && <div className="mb-3">{create}</div>}
      <div className={pick ? 'picker list' : 'library list'}>
        {matches.map((ex) => {
          const item = (
            <>
              <span className="tile">
                <Dumbbell size={20} />
              </span>
              <div className="grow">
                <strong>{ex.name}</strong>
                <small>
                  {ex.group}
                  {custom.includes(ex) ? ' · Personalizado' : ''}
                </small>
              </div>
            </>
          )
          return pick ? (
            <button className="row" key={ex.name} onClick={() => pick(ex)}>
              {item}
              <Plus size={18} />
            </button>
          ) : (
            <div className="panel row" key={ex.name}>
              {item}
            </div>
          )
        })}
        {!matches.length && <p>No hay ejercicios disponibles con ese filtro.</p>}
      </div>
      {adding && (
        <Modal title="Nuevo ejercicio" close={() => setAdding(false)}>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              const values = new FormData(event.currentTarget)
              const name = String(values.get('name')).trim()
              if (!name || all.some((e) => normalize(e.name) === normalize(name))) {
                setError('Escribe un nombre nuevo y diferente.')
                return
              }
              const exercise = { name, group: String(values.get('group')) }
              updatePlan({ custom: [exercise, ...custom] })
              setSearch('')
              setGroup('')
              setAdding(false)
              pick?.(exercise)
            }}
          >
            <label>
              Nombre
              <input name="name" required maxLength={70} defaultValue={search} />
            </label>
            <label>
              Grupo muscular
              <select name="group" defaultValue={group || groups[0]}>
                {groups.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="btn">Guardar ejercicio</button>
          </form>
        </Modal>
      )}
    </>
  )
}

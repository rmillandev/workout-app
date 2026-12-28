import { UserRound } from 'lucide-react'
import { Modal } from '../components/UI'
import { InstallApp } from '../components/InstallApp'
import { SignOut } from './SignOut'
import { useJournal, updatePlan } from '../stores/journal'
import { close } from '../stores/overlay'
import type { Unit } from '../utils/workout'
export function Profile() {
  const {
    user,
    journal: {
      plan: { profile },
    },
    cache,
    status,
  } = useJournal()
  return (
    <Modal title="Mi perfil" close={close}>
      <div className="flex gap-3 items-center mb-5">
        <UserRound />
        <p>{user?.email}</p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const form = new FormData(e.currentTarget)
          updatePlan({
            profile: {
              name: String(form.get('name')).trim(),
              goal: Number(form.get('goal')),
              rest: Number(form.get('rest')),
              unit: form.get('unit') as Unit,
            },
          })
          close()
        }}
      >
        <label>
          Nombre
          <input required maxLength={30} pattern=".*\S.*" name="name" defaultValue={profile.name} />
        </label>
        <div className="pair">
          <label>
            Unidad de peso
            <select name="unit" defaultValue={profile.unit}>
              <option value="kg">Kilogramos</option>
              <option value="lb">Libras</option>
            </select>
          </label>
          <label>
            Sesiones por semana
            <input
              type="number"
              name="goal"
              required
              min={1}
              max={14}
              defaultValue={profile.goal}
            />
          </label>
        </div>
        <label>
          Descanso entre series (segundos)
          <input required type="number" name="rest" min={0} max={900} defaultValue={profile.rest} />
          <small>Usa 0 para desactivar el temporizador.</small>
        </label>
        <button className="btn" disabled={!cache && ['setup', 'storage', 'error'].includes(status)}>
          Guardar cambios
        </button>
      </form>
      <div className="profile-actions">
        <InstallApp />
        <SignOut />
      </div>
    </Modal>
  )
}

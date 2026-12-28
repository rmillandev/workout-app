import { Cloud, LogOut, UserRound } from 'lucide-react'
import { Modal } from '../components/UI'
import { supabase } from '../services/supabase'
import { useJournal, updatePlan } from '../stores/journal'
import { show, close } from '../stores/overlay'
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
        <p>{user ? user.email : 'Modo local · Solo en este navegador'}</p>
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
      <div className="mt-5">
        {user ? (
          <>
            <button
              className="text-btn"
              disabled={!!cache?.pending.length}
              onClick={() => void supabase?.auth.signOut({ scope: 'local' })}
            >
              <LogOut size={18} />
              Cerrar sesión
            </button>
            {!!cache?.pending.length && <small>Espera a que se sincronicen los cambios.</small>}
          </>
        ) : (
          <button className="btn secondary w-full" onClick={() => show('auth')}>
            <Cloud size={19} />
            Iniciar sesión o crear cuenta
          </button>
        )}
      </div>
    </Modal>
  )
}

import { useState } from 'react'
import { LogOut } from 'lucide-react'
import { supabase } from '../services/supabase'
import { useJournal } from '../stores/journal'

export function SignOut() {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const pending = useJournal((state) => Boolean(state.cache?.pending.length))
  return (
    <div className="exit-account">
      <button
        type="button"
        className="text-btn"
        disabled={busy}
        onClick={async () => {
          if (!supabase) return
          setFailed(false)
          setBusy(true)
          try {
            const { error } = await supabase.auth.signOut({ scope: 'local' })
            if (error) setFailed(true)
          } catch {
            setFailed(true)
          } finally {
            setBusy(false)
          }
        }}
      >
        <LogOut size={18} />
        {busy ? 'Cerrando sesión…' : 'Cerrar sesión'}
      </button>
      {pending && (
        <small>Hay cambios sin sincronizar. Espera a que se guarden antes de salir.</small>
      )}
      {failed && (
        <p role="alert">No se pudo cerrar la sesión. Revisa tu conexión y vuelve a intentarlo.</p>
      )}
    </div>
  )
}

import type { SupabaseClient, User } from '@supabase/supabase-js'

export type Access =
  { screen: 'checking' | 'login' | 'recovery' | 'unavailable' } | { screen: 'journal'; user: User }

// Mantener el diario cerrado mientras se comprueba una sesión restaurada.
// Una respuesta tardía de otra cuenta nunca debe volver a abrir el diario.
export function watchSession(client: SupabaseClient | null, change: (access: Access) => void) {
  if (!client) {
    change({ screen: 'login' })
    return
  }
  let generation = 0
  let current: string | undefined
  const { data } = client.auth.onAuthStateChange((event, session) => {
    const user = session?.user
    if (!session || !user || user.is_anonymous) {
      generation++
      current = undefined
      change({ screen: 'login' })
      return
    }
    if (event === 'PASSWORD_RECOVERY') {
      generation++
      current = user.id
      change({ screen: 'recovery' })
      return
    }
    if (current === user.id) return
    const token = ++generation
    current = user.id
    change({ screen: 'checking' })
    // Se sale del callback de Supabase antes de realizar otra llamada al cliente.
    void Promise.resolve().then(async () => {
      if (token !== generation) return
      try {
        const result = await client.auth.getUser(session.access_token)
        if (token !== generation) return
        const verified = result.data.user
        if (result.error || !verified || verified.is_anonymous || verified.id !== user.id) {
          current = undefined
          change({
            screen:
              result.error?.status === 0 || (result.error?.status ?? 0) >= 500
                ? 'unavailable'
                : 'login',
          })
          return
        }
        change({ screen: 'journal', user: verified })
      } catch {
        if (token !== generation) return
        current = undefined
        change({ screen: 'unavailable' })
      }
    })
  })
  return () => {
    generation++
    data.subscription.unsubscribe()
  }
}

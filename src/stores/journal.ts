import { create } from 'zustand'
import type { User } from '@supabase/supabase-js'
import { initialJournal, type Journal, type Entry, type Plan, type Session } from '../utils/workout'
import { loadRemote, sendRemote } from '../services/records'
import { supabase } from '../services/supabase'
import { initialCache, mergePending, type Cache } from '../utils/records'

type Status =
  'loading' | 'signedOut' | 'saving' | 'ready' | 'error' | 'setup' | 'import' | 'storage'
type State = { journal: Journal; status: Status; user: User | null; cache: Cache | null }
export const useJournal = create<State>(() => ({
  journal: initialJournal(''),
  status: 'loading',
  user: null,
  cache: null,
}))
const key = (user: User) => 'workout.v1.' + user.id
const legacyKey = 'workout.v1.local'
const legacyOwner = legacyKey + '.owner'
let timer: number
let generation = 0
let uploading = false

function read(storageKey: string): Cache | null {
  const json = localStorage.getItem(storageKey)
  return json ? JSON.parse(json) : null
}
function canImport(user: User) {
  const owner = localStorage.getItem(legacyOwner)
  return (!owner || owner === user.id) && localStorage.getItem(legacyKey) !== null
}
function save(cache: Cache, status: Status) {
  const { user } = useJournal.getState()
  if (!user) return
  try {
    localStorage.setItem(key(user), JSON.stringify(cache))
  } catch {
    status = 'storage'
  }
  useJournal.setState({ journal: cache.journal, cache, status })
}
function failed(err: unknown) {
  const code = (err as { code?: string })?.code
  const setup = ['PGRST202', 'PGRST205', '42883', '42P01'].includes(code ?? '')
  useJournal.setState({ status: setup ? 'setup' : 'error' })
}
function schedule() {
  window.clearTimeout(timer)
  timer = window.setTimeout(flush, 500)
}
export async function flush() {
  const { cache, user } = useJournal.getState()
  if (!supabase || !user || !cache?.pending.length || uploading || !navigator.onLine) return
  uploading = true
  const token = generation
  try {
    await sendRemote(supabase, user.id, cache)
    if (token !== generation) return
    // Puede haber cambios más recientes mientras se sube el borrador.
    if (useJournal.getState().cache === cache) save({ ...cache, pending: [] }, 'ready')
    else schedule()
  } catch (err) {
    if (token === generation) failed(err)
  } finally {
    if (token === generation) uploading = false
  }
}
export function initialize(importLocal: boolean) {
  const { journal, user, status } = useJournal.getState()
  if (!user || (importLocal && status !== 'import')) return
  let cache = initialCache(journal)
  if (importLocal) {
    try {
      // Otra pestaña pudo completar la importación durante la confirmación.
      if (!canImport(user)) return void openJournal(user)
      const legacy = read(legacyKey)
      if (!legacy) throw new Error('Diario local no disponible')
      cache = initialCache(legacy.journal)
      localStorage.setItem(legacyOwner, user.id)
    } catch {
      useJournal.setState({ status: 'storage' })
      return
    }
  }
  save(cache, 'saving')
  schedule()
}
export function closeJournal() {
  generation++
  uploading = false
  window.clearTimeout(timer)
  useJournal.setState({ journal: initialJournal(''), user: null, cache: null, status: 'signedOut' })
}
export async function openJournal(user: User) {
  const token = ++generation
  uploading = false
  window.clearTimeout(timer)
  const journal = initialJournal(user.email?.split('@')[0].slice(0, 30) || 'Atleta')
  useJournal.setState({ journal, status: 'loading', user, cache: null })
  let local: Cache | null
  try {
    local = read(key(user))
  } catch {
    useJournal.setState({ status: 'storage' })
    return
  }
  try {
    if (!supabase) throw new Error('Falta la configuración de Supabase')
    const remote = await loadRemote(supabase, user.id)
    if (token !== generation) return
    if (!remote) {
      if (local) {
        save(initialCache(local.journal), 'saving')
        schedule()
      } else if (canImport(user)) useJournal.setState({ status: 'import' })
      else initialize(false)
      return
    }
    // Solo se reemplazan las filas que se editaron en este dispositivo.
    const merged = mergePending(remote, local)
    save(merged, merged.pending.length ? 'saving' : 'ready')
    if (merged.pending.length) schedule()
  } catch (err) {
    if (token !== generation) return
    if (local) useJournal.setState({ cache: local, journal: local.journal })
    failed(err)
  }
}
export function retry() {
  const { cache, user, status } = useJournal.getState()
  if (!user) return
  if (status === 'storage' && cache) {
    save(cache, cache.pending.length ? 'saving' : 'ready')
    void flush()
  } else if (cache?.pending.length) void flush()
  else void openJournal(user)
}
function commit(change: Partial<Journal>, ids: string[]) {
  const { journal, user, cache } = useJournal.getState()
  if (!user || !cache) return
  const pending = [...new Set([...cache.pending, ...ids])]
  save({ journal: { ...journal, ...change }, pending }, 'saving')
  schedule()
}
export const updatePlan = (plan: Partial<Omit<Plan, 'library'>>) =>
  commit({ plan: { ...useJournal.getState().journal.plan, ...plan } }, Object.keys(plan))
export const updateSession = (active: Session | null) => commit({ active }, ['active'])
export function addEntry(entry: Entry, end = false) {
  const { entries } = useJournal.getState().journal
  const updated = [entry, ...entries.filter((e) => e.id !== entry.id)].sort((a, b) =>
    b.date.localeCompare(a.date),
  )
  commit(
    { entries: updated, ...(end ? { active: null } : {}) },
    end ? [entry.id, 'active'] : [entry.id],
  )
}
export function removeEntry(id: string) {
  commit({ entries: useJournal.getState().journal.entries.filter((e) => e.id !== id) }, [id])
}

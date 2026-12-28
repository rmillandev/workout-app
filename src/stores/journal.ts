import { create } from 'zustand'
import type { User } from '@supabase/supabase-js'
import { initialJournal, type Journal, type Entry, type Plan, type Session } from '../utils/workout'
import { loadRemote, sendRemote } from '../services/records'
import { rows, mergePending, type Cache } from '../utils/records'

type Status = 'loading' | 'local' | 'saving' | 'ready' | 'error' | 'setup' | 'import' | 'storage'
type State = { journal: Journal; status: Status; user: User | null; cache: Cache | null }
export const useJournal = create<State>(() => ({
  journal: initialJournal(),
  status: 'loading',
  user: null,
  cache: null,
}))
const key = (user: User | null) => 'workout.v1.' + (user?.id ?? 'local')
let timer: number
let generation = 0
let uploading = false

function read(user: User | null): Cache | null {
  const json = localStorage.getItem(key(user))
  return json ? JSON.parse(json) : null
}
function save(cache: Cache, status: Status) {
  const { user } = useJournal.getState()
  try {
    localStorage.setItem(key(user), JSON.stringify(cache))
  } catch {
    status = 'storage'
  }
  useJournal.setState({ journal: cache.journal, cache, status })
}
function failed(err: unknown) {
  const code = (err as { code?: string })?.code
  useJournal.setState({ status: code === 'PGRST205' || code === '42P01' ? 'setup' : 'error' })
}
function schedule() {
  window.clearTimeout(timer)
  timer = window.setTimeout(flush, 500)
}
export async function flush() {
  const { cache, user } = useJournal.getState()
  if (!user || !cache?.pending.length || uploading) return
  uploading = true
  const token = generation
  try {
    await sendRemote(user.id, cache)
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
  const { journal } = useJournal.getState()
  const initial = importLocal ? (read(null)?.journal ?? journal) : journal
  save({ journal: initial, pending: rows(initial).map((r) => r.id) }, 'saving')
  schedule()
}
export async function openJournal(user: User | null) {
  const token = ++generation
  uploading = false
  window.clearTimeout(timer)
  const journal = initialJournal(
    user ? user.email?.split('@')[0].slice(0, 30) || 'Atleta' : 'Ronald',
  )
  useJournal.setState({ journal, status: 'loading', user, cache: null })
  let local: Cache | null
  try {
    local = read(user)
  } catch {
    useJournal.setState({ status: 'storage' })
    return
  }
  if (!user) {
    useJournal.setState({ journal: local?.journal ?? journal, cache: local, status: 'local' })
    return
  }
  try {
    const records = await loadRemote(user.id)
    if (token !== generation) return
    if (!records.length && !local?.pending.length) {
      if (read(null)) useJournal.setState({ status: 'import' })
      else initialize(false)
      return
    }
    // Solo se reemplazan las filas que se editaron en este dispositivo.
    const merged = mergePending(records, local, journal)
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
  if (status === 'storage' && cache) {
    save(cache, user ? (cache.pending.length ? 'saving' : 'ready') : 'local')
    if (user) void flush()
  } else if (cache?.pending.length) void flush()
  else void openJournal(user)
}
function commit(change: Partial<Journal>, ids: string[]) {
  const { journal, user, cache } = useJournal.getState()
  const pending = user ? [...new Set([...(cache?.pending ?? []), ...ids])] : []
  save({ journal: { ...journal, ...change }, pending }, user ? 'saving' : 'local')
  if (user) schedule()
}
export const updatePlan = (plan: Partial<Plan>) =>
  commit({ plan: { ...useJournal.getState().journal.plan, ...plan } }, ['plan'])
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

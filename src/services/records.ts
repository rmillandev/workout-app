import type { SupabaseClient } from '@supabase/supabase-js'
import { changes, type Cache } from '../utils/records.ts'
import { decodeJournal, type Snapshot } from './relational.ts'

export async function loadRemote(client: SupabaseClient, user: string) {
  const { data, error } = await client.rpc('load_workout_journal', { p_user_id: user })
  if (error) throw error
  return data === null ? null : decodeJournal(data as Snapshot)
}

export async function sendRemote(client: SupabaseClient, user: string, cache: Cache) {
  const { error } = await client.rpc('save_workout_changes', {
    p_user_id: user,
    p_changes: changes(cache),
  })
  if (error) throw error
}

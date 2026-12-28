import { supabase } from './supabase'
import { changes, type Row, type Cache } from '../utils/records'
export async function loadRemote(user: string) {
  const records: Row[] = []
  const limit = 250
  while (true) {
    const { data, error } = await supabase!
      .from('workout_entries')
      .select('id,kind,payload')
      .eq('user_id', user)
      .order('id')
      .range(records.length, records.length + limit - 1)
    if (error) throw error
    records.push(...data)
    if (data.length < limit) return records
  }
}
export async function sendRemote(user: string, cache: Cache) {
  const { changed, removed } = changes(cache)
  if (changed.length) {
    const { error } = await supabase!.from('workout_entries').upsert(
      changed.map((row) => ({ ...row, user_id: user })),
      { onConflict: 'user_id,id' },
    )
    if (error) throw error
  }
  if (removed.length) {
    const { error } = await supabase!
      .from('workout_entries')
      .delete()
      .eq('user_id', user)
      .in('id', removed)
    if (error) throw error
  }
}

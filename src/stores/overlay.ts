import { create } from 'zustand'
import type { Entry, Routine } from '../utils/workout'
type Dialog =
  | 'profile'
  | 'run'
  | 'measure'
  | 'new'
  | 'resume'
  | { routine: Routine }
  | { edit: Routine }
  | { entry: Entry }
  | null
export const useOverlay = create<{ dialog: Dialog }>(() => ({ dialog: null }))
export function show(dialog: Dialog) {
  useOverlay.setState({ dialog })
}
export const close = () => show(null)

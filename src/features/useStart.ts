import { useNavigate } from 'react-router-dom'
import { startWorkout, type Routine } from '../utils/workout'
import { useJournal, updateSession } from '../stores/journal'
import { close, show } from '../stores/overlay'

export function useStart() {
  const navigate = useNavigate()
  return (r?: Routine) => {
    const { journal } = useJournal.getState()
    if (journal.active) {
      show('resume')
      return
    }
    updateSession(startWorkout(journal, r))
    close()
    navigate('/entrenar')
  }
}

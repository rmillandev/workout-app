import { create } from 'zustand'

type InstallPrompt = Event & {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
type PwaState = {
  installed: boolean
  prompt: InstallPrompt | null
  online: boolean
  worker: 'idle' | 'update' | 'unavailable'
}

const standalone = window.matchMedia('(display-mode: standalone)')
const isStandalone = () =>
  standalone.matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone)

export const usePwa = create<PwaState>(() => ({
  installed: isStandalone(),
  prompt: null,
  online: navigator.onLine,
  worker: 'idle',
}))

function installed() {
  usePwa.setState({ installed: true, prompt: null })
}

export async function requestInstall() {
  const { prompt } = usePwa.getState()
  if (!prompt) return false
  // El navegador solo permite usar cada evento una vez.
  usePwa.setState({ prompt: null })
  try {
    await prompt.prompt()
    if ((await prompt.userChoice).outcome === 'accepted') installed()
    return true
  } catch {
    return false
  }
}

async function registerWorker() {
  if (!('serviceWorker' in navigator)) {
    usePwa.setState({ worker: 'unavailable' })
    return
  }
  try {
    const registration = await navigator.serviceWorker.register('/sw.js', {
      scope: '/',
      updateViaCache: 'none',
    })
    // La nueva versión se activa al cerrar las ventanas, sin interrumpir una serie.
    const observe = () => {
      const worker = registration.installing
      const check = () => {
        if (registration.waiting && registration.active) usePwa.setState({ worker: 'update' })
        if (worker?.state === 'redundant' && !registration.active)
          usePwa.setState({ worker: 'unavailable' })
      }
      worker?.addEventListener('statechange', check)
      check()
    }
    registration.addEventListener('updatefound', observe)
    observe()
  } catch {
    usePwa.setState({ worker: 'unavailable' })
  }
}

export function startPwa(enableWorker: boolean) {
  // Capturar la invitación aunque el login aún esté cargando.
  window.addEventListener('beforeinstallprompt', (event) => {
    if (isStandalone()) return
    event.preventDefault()
    usePwa.setState({ installed: false, prompt: event as InstallPrompt })
  })
  window.addEventListener('appinstalled', installed)
  standalone.addEventListener?.('change', () => usePwa.setState({ installed: isStandalone() }))
  window.addEventListener('offline', () => usePwa.setState({ online: false }))
  window.addEventListener('online', () => usePwa.setState({ online: true }))
  if (enableWorker) {
    if (document.readyState === 'complete') void registerWorker()
    else window.addEventListener('load', registerWorker, { once: true })
  }
}

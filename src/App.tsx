import { lazy, Suspense, useEffect, useState } from 'react'
import {
  BrowserRouter,
  NavLink,
  Link,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import {
  ChartNoAxesCombined,
  ChevronDown,
  CloudCheck,
  CloudOff,
  Dumbbell,
  History as HistoryIcon,
  House,
  LayoutGrid,
} from 'lucide-react'
import { close, show, useOverlay } from './stores/overlay'
import { closeJournal, flush, initialize, openJournal, retry, useJournal } from './stores/journal'
import { dateKey } from './utils/workout'
import { supabase } from './services/supabase'
import { usePwa } from './services/pwa'
import { Confirm } from './components/UI'
import Home from './pages/Home'
import Routines, { RoutineDetail, RoutineEditor } from './pages/Routines'
import Exercises from './pages/Exercises'
import History from './pages/History'
import Training from './pages/Training'
import { EntryDetail, LogForm } from './features/Logs'
import { Profile } from './features/Profile'
import { SignOut } from './features/SignOut'
import { watchSession, type Access } from './services/session'
import './App.css'

const Account = lazy(() => import('./features/Account').then((m) => ({ default: m.Account })))
const Progress = lazy(() => import('./pages/Progress'))
const links = [
  { to: '/', label: 'Inicio', icon: House },
  { to: '/rutinas', label: 'Rutinas', icon: LayoutGrid },
  { to: '/ejercicios', label: 'Ejercicios', icon: Dumbbell },
  { to: '/historial', label: 'Historial', icon: HistoryIcon },
  { to: '/progreso', label: 'Progreso', icon: ChartNoAxesCombined },
]

function Dialogs() {
  const dialog = useOverlay((s) => s.dialog)
  const navigate = useNavigate()
  if (!dialog) return null
  if (typeof dialog === 'object') {
    if ('routine' in dialog) return <RoutineDetail routine={dialog.routine} />
    if ('edit' in dialog) return <RoutineEditor routine={dialog.edit} />
    return <EntryDetail entry={dialog.entry} />
  }
  switch (dialog) {
    case 'profile':
      return <Profile />
    case 'new':
      return <RoutineEditor />
    case 'resume':
      return (
        <Confirm
          title="Ya tienes una sesión en curso"
          text="Finaliza o descarta la sesión anterior antes de iniciar otra."
          close={close}
          action="Continuar sesión"
          danger={false}
          yes={() => {
            close()
            navigate('/entrenar')
          }}
        />
      )
    default:
      return <LogForm kind={dialog} />
  }
}

function Shell() {
  const online = usePwa((s) => s.online)
  const {
    user,
    status,
    journal: {
      active,
      plan: { profile },
    },
    cache,
  } = useJournal()
  const [today, setToday] = useState(dateKey)
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
    document.getElementById('main')?.focus({ preventScroll: true })
  }, [pathname])
  useEffect(() => {
    const timer = window.setInterval(() => setToday(dateKey()), 30000)
    return () => window.clearInterval(timer)
  }, [])
  const problem = status === 'error' || status === 'setup' || status === 'storage'
  const offline = !online && cache && status !== 'storage' && status !== 'setup'
  if (!user || status === 'loading')
    return (
      <p className="centered" role="status">
        Cargando tu diario…
      </p>
    )
  if (status === 'import')
    return (
      <div className="centered panel">
        <h2>Tu cuenta está vacía</h2>
        <p>¿Quieres copiar el perfil y los entrenamientos locales a {user?.email}?</p>
        <div className="actions">
          <button className="btn secondary" onClick={() => initialize(false)}>
            Empezar de cero
          </button>
          <button className="btn" onClick={() => initialize(true)}>
            Importar mis datos
          </button>
        </div>
        <SignOut />
      </div>
    )
  return (
    <>
      <a href="#main" className="skip">
        Saltar al contenido
      </a>
      <header className="topbar">
        <div className="shell">
          <Link to="/" className="brand">
            <img src="/favicon.svg" alt="" />
            WORKOUT
          </Link>
          <nav aria-label="Principal">
            {links.map(({ to, label, icon: Icon }) => (
              <NavLink to={to} key={to}>
                <Icon size={19} />
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="account">
            <button
              className="cloud"
              onClick={() => show('profile')}
              aria-label={offline ? 'Mi perfil, sin conexión' : 'Estado de la cuenta'}
              disabled={problem && !cache}
            >
              {offline ? <CloudOff size={19} /> : <CloudCheck size={19} />}
              <span>
                {offline
                  ? 'Sin conexión'
                  : status === 'saving'
                    ? 'Guardando…'
                    : problem
                      ? 'Pendiente'
                      : 'Sincronizado'}
              </span>
            </button>
            <button
              className="avatar"
              disabled={problem && !cache}
              onClick={() => show('profile')}
              aria-label="Mi perfil"
            >
              <strong>{profile.name[0]?.toUpperCase()}</strong>
              <ChevronDown size={17} />
            </button>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="shell">
        {offline && (
          <p className="mb-4 text-sm" role="status">
            Sin conexión. Puedes seguir entrenando. Tus cambios se guardan en este dispositivo y se
            sincronizarán al volver a conectarte.
          </p>
        )}
        {problem && !offline && (
          <div className="notice" role="alert">
            <p>
              {status === 'setup'
                ? 'Falta ejecutar 002_workout_relational.sql en el editor SQL de Supabase. Al terminar pulsa Reintentar.'
                : status === 'storage'
                  ? 'El navegador no pudo guardar tus datos. Revisa el espacio y los permisos de almacenamiento.'
                  : 'No se pudo sincronizar. Revisa tu conexión.'}
            </p>
            <button className="text-btn" onClick={retry}>
              Reintentar
            </button>
            {!cache && <SignOut />}
          </div>
        )}
        {(!problem || cache) && (
          <>
            {active && pathname !== '/' && pathname !== '/entrenar' && (
              <Link className="text-btn mb-4" to="/entrenar">
                Continuar sesión · {active.name}
              </Link>
            )}
            <Suspense fallback={<p role="status">Cargando…</p>}>
              <Routes>
                <Route path="/" element={<Home today={today} />} />
                <Route path="/rutinas" element={<Routines />} />
                <Route path="/ejercicios" element={<Exercises />} />
                <Route path="/historial" element={<History />} />
                <Route path="/progreso" element={<Progress today={today} />} />
                <Route path="/entrenar" element={<Training />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </>
        )}
      </main>
      <Suspense fallback={null}>
        <Dialogs />
      </Suspense>
    </>
  )
}

export default function App() {
  const [access, setAccess] = useState<Access>({ screen: 'checking' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const stop = watchSession(supabase, (next) => {
      close()
      if (next.screen === 'journal') void openJournal(next.user)
      else closeJournal()
      setAccess(next)
    })
    const reconnect = () => {
      const { status } = useJournal.getState()
      if (status === 'error' || status === 'saving') retry()
    }
    window.addEventListener('online', reconnect)
    window.addEventListener('pagehide', flush)
    return () => {
      stop?.()
      window.removeEventListener('online', reconnect)
      window.removeEventListener('pagehide', flush)
    }
  }, [attempt])
  useEffect(() => {
    if (access.screen !== 'unavailable') return
    const retryAccess = () => setAttempt((n) => n + 1)
    window.addEventListener('online', retryAccess)
    return () => window.removeEventListener('online', retryAccess)
  }, [access.screen])
  const checking = (
    <p role="status" className="centered">
      Comprobando sesión…
    </p>
  )
  if (access.screen === 'checking') return checking
  if (access.screen === 'unavailable')
    return (
      <main className="centered panel">
        <h1>Conexión pendiente</h1>
        <p className="my-5">No se pudo verificar tu sesión. Revisa tu conexión a internet.</p>
        <button className="btn" onClick={() => setAttempt((n) => n + 1)}>
          Reintentar
        </button>
        <SignOut />
      </main>
    )
  if (access.screen !== 'journal')
    return (
      <Suspense fallback={checking}>
        <Account key={access.screen} recovery={access.screen === 'recovery'} />
      </Suspense>
    )
  return (
    <BrowserRouter>
      <Shell key={access.user.id} />
    </BrowserRouter>
  )
}

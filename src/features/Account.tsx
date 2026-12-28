import { useState } from 'react'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import type { AuthError } from '@supabase/supabase-js'
import { supabase } from '../services/supabase'
import { usePwa } from '../services/pwa'
import { InstallApp } from '../components/InstallApp'
import { SignOut } from './SignOut'
import '../styles/account.css'

const modes = {
  login: ['Bienvenido', 'Inicia sesión para acceder a tus entrenamientos.', 'Iniciar sesión'],
  signup: ['Crea tu cuenta', 'Registra tus entrenamientos y sigue tu progreso.', 'Crear cuenta'],
  forgot: [
    'Recupera tu cuenta',
    'Te enviaremos un enlace para cambiar tu contraseña.',
    'Enviar enlace',
  ],
  reset: [
    'Nueva contraseña',
    'Elige una contraseña de al menos 8 caracteres.',
    'Guardar contraseña',
  ],
}
type Mode = keyof typeof modes

function explain(error: AuthError) {
  if (error.status === 429)
    return 'Demasiados intentos. Espera unos minutos antes de volver a intentarlo.'
  if (error.code === 'invalid_credentials') return 'El correo o la contraseña son incorrectos.'
  if (error.code === 'email_not_confirmed') return 'Confirma tu correo antes de iniciar sesión.'
  if (error.code === 'weak_password') return 'Usa una contraseña más segura.'
  if (error.code === 'same_password') return 'Elige una contraseña diferente a la anterior.'
  if (error.code === 'user_already_exists')
    return 'Ya existe una cuenta con este correo. Inicia sesión.'
  if (error.code === 'signup_disabled') return 'El registro está desactivado.'
  return 'No se pudo completar la solicitud. Revisa los datos y tu conexión.'
}

const emailSchema = z.string().trim().pipe(z.email('Escribe un correo válido.'))
const newPassword = z.string().min(8, 'Usa al menos 8 caracteres.')

export function Account({ recovery }: { recovery: boolean }) {
  const online = usePwa((s) => s.online)
  const [mode, setMode] = useState<Mode>(recovery ? 'reset' : 'login')
  const [visible, setVisible] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [title, description, action] = modes[mode]
  const schema = z.object({
    email: mode === 'reset' ? z.string() : emailSchema,
    password:
      mode === 'forgot'
        ? z.string()
        : mode === 'login'
          ? z.string().min(1, 'Escribe tu contraseña.')
          : newPassword,
  })
  const {
    register,
    handleSubmit,
    reset,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  })
  function switchMode(next: Mode) {
    reset({ email: getValues('email'), password: '' })
    setVisible(false)
    setError('')
    setMessage('')
    setMode(next)
  }
  const submit = handleSubmit(async ({ email, password }) => {
    if (!supabase || isSubmitting || !online) return
    setError('')
    setMessage('')
    try {
      const { auth } = supabase
      if (mode === 'forgot') {
        const result = await auth.resetPasswordForEmail(email, { redirectTo: location.origin })
        if (result.error) return setError(explain(result.error))
        switchMode('login')
        setMessage(
          'Si tu cuenta existe, recibirás un enlace en tu correo para cambiar la contraseña.',
        )
      } else if (mode === 'reset') {
        const result = await auth.updateUser({ password })
        if (result.error) return setError(explain(result.error))
        window.location.replace(location.origin)
      } else {
        const result =
          mode === 'signup'
            ? await auth.signUp({ email, password, options: { emailRedirectTo: location.origin } })
            : await auth.signInWithPassword({ email, password })
        if (result.error) return setError(explain(result.error))
        if (!result.data.session) {
          switchMode('login')
          setMessage('Revisa tu correo para confirmar la cuenta y luego inicia sesión.')
        }
      }
    } catch {
      setError('No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.')
    }
  })
  return (
    <main className="access-page">
      <div className="access-photo">
        <div className="brand">
          <img src="/favicon.svg" alt="" />
          WORKOUT
        </div>
        <div className="access-motto" aria-hidden="true">
          Cada serie
          <br />
          <span>cuenta.</span>
        </div>
      </div>
      <section className="access-panel" aria-labelledby="access-title">
        <div className="access-content">
          <h1 id="access-title">
            {title}
            <span className="accent">.</span>
          </h1>
          <p>{description}</p>
          <form onSubmit={submit} noValidate aria-busy={isSubmitting}>
            {mode !== 'reset' && (
              <div>
                <label htmlFor="login-email">Correo electrónico</label>
                <div className="access-input">
                  <Mail aria-hidden="true" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    placeholder="tu@correo.com"
                    required
                    autoCapitalize="none"
                    spellCheck={false}
                    readOnly={isSubmitting}
                    aria-invalid={!!errors.email}
                    aria-describedby={errors.email ? 'email-error' : undefined}
                    {...register('email')}
                  />
                </div>
                {errors.email && (
                  <p id="email-error" role="alert">
                    {errors.email.message}
                  </p>
                )}
              </div>
            )}
            {mode !== 'forgot' && (
              <div>
                <label htmlFor="login-password">
                  {mode === 'reset' ? 'Nueva contraseña' : 'Contraseña'}
                </label>
                <div className="access-input">
                  <LockKeyhole aria-hidden="true" />
                  <input
                    id="login-password"
                    type={visible ? 'text' : 'password'}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    placeholder={mode === 'login' ? 'Tu contraseña' : 'Mínimo 8 caracteres'}
                    required
                    readOnly={isSubmitting}
                    aria-invalid={!!errors.password}
                    aria-describedby={errors.password ? 'password-error' : undefined}
                    {...register('password')}
                  />
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    onClick={() => setVisible(!visible)}
                  >
                    {visible ? <EyeOff /> : <Eye />}
                  </button>
                </div>
                {errors.password && (
                  <p id="password-error" role="alert">
                    {errors.password.message}
                  </p>
                )}
              </div>
            )}
            {mode === 'login' && (
              <button
                type="button"
                className="text-btn forgot"
                disabled={isSubmitting}
                onClick={() => switchMode('forgot')}
              >
                ¿Olvidaste tu contraseña?
              </button>
            )}
            {message && <p role="status">{message}</p>}
            {error && <p role="alert">{error}</p>}
            {!supabase && (
              <p role="alert">
                No se puede iniciar sesión. Revisa la configuración de Supabase en .env.local.
              </p>
            )}
            {!online && (
              <p role="status">Sin conexión. Vuelve a conectarte para acceder a tu cuenta.</p>
            )}
            <button className="btn" type="submit" disabled={isSubmitting || !supabase || !online}>
              {isSubmitting ? 'Un momento…' : action}
              <ArrowRight size={19} />
            </button>
          </form>
          <div className="access-foot">
            {mode === 'reset' ? (
              <SignOut />
            ) : (
              <>
                {mode === 'login'
                  ? '¿No tienes cuenta?'
                  : mode === 'signup'
                    ? '¿Ya tienes cuenta?'
                    : ''}
                <button
                  className="text-btn"
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}
                >
                  {mode === 'login'
                    ? 'Crear cuenta'
                    : mode === 'forgot'
                      ? 'Volver a iniciar sesión'
                      : 'Iniciar sesión'}
                </button>
              </>
            )}
          </div>
          {mode === 'login' && <InstallApp />}
        </div>
      </section>
    </main>
  )
}

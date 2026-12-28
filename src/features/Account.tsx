import { useState } from 'react'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Modal } from '../components/UI'
import { supabase } from '../services/supabase'

import { close } from '../stores/overlay'

const schema = z.object({
  email: z.email('Revisa tu correo.'),
  password: z.string().min(8, 'Usa al menos 8 caracteres.'),
})
export function Account() {
  const [signup, change] = useState(false)
  const [message, setMessage] = useState('')
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) })
  const submit = handleSubmit(async (credentials) => {
    if (!supabase) return
    setMessage('')
    const result = signup
      ? await supabase.auth.signUp({
          ...credentials,
          options: { emailRedirectTo: location.origin },
        })
      : await supabase.auth.signInWithPassword(credentials)
    if (result.error) {
      setMessage(
        result.error.code === 'invalid_credentials'
          ? 'Correo o contraseña incorrectos.'
          : result.error.code === 'email_not_confirmed'
            ? 'Confirma primero tu correo.'
            : 'No se pudo acceder. ' + result.error.message,
      )
    } else if (!result.data.session)
      setMessage('Revisa tu correo para confirmar la cuenta y luego inicia sesión.')
  })
  return (
    <Modal title={signup ? 'Crear cuenta' : 'Iniciar sesión'} close={close} busy={isSubmitting}>
      <p className="mb-5">
        Sincroniza tus entrenamientos con Supabase. El perfil local se mantiene en este navegador.
      </p>
      <form onSubmit={submit}>
        <label>
          Correo electrónico
          <input autoComplete="email" type="email" {...register('email')} />
        </label>
        {errors.email && <p role="alert">{errors.email.message}</p>}
        <label>
          Contraseña
          <input
            type="password"
            autoComplete={signup ? 'new-password' : 'current-password'}
            {...register('password')}
          />
        </label>
        {errors.password && <p role="alert">{errors.password.message}</p>}
        {message && <p role="status">{message}</p>}
        {!supabase && <p role="alert">Revisa la configuración de Supabase en .env.local.</p>}
        <button className="btn" disabled={isSubmitting || !supabase}>
          {isSubmitting ? 'Conectando…' : signup ? 'Crear cuenta' : 'Iniciar sesión'}
        </button>
        <button
          type="button"
          className="text-btn"
          disabled={isSubmitting}
          onClick={() => {
            setMessage('')
            change(!signup)
          }}
        >
          {signup ? 'Ya tengo una cuenta' : 'Crear cuenta'}
        </button>
      </form>
    </Modal>
  )
}

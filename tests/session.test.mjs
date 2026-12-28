import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate as tick } from 'node:timers/promises'
import { createClient } from '@supabase/supabase-js'
import { watchSession } from '../src/services/session.ts'

const user = { id: 'a', email: 'atleta@example.com' }
const session = {
  user,
  access_token: 'test-access',
  refresh_token: 'test-refresh',
  token_type: 'bearer',
  expires_in: 3600,
}
const verified = { data: { user }, error: null }

test('El SDK de Supabase abre el diario al iniciar sesión y lo cierra al salir', async (t) => {
  const requests = []
  const client = createClient('https://local.invalid', 'test-only', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: async (url, init) => {
        const { pathname } = new URL(url)
        requests.push([init.method, pathname])
        if (pathname === '/auth/v1/token') return Response.json(session)
        if (pathname === '/auth/v1/user') return Response.json(user)
        if (pathname === '/auth/v1/logout') return new Response(null, { status: 204 })
        throw Error('Solicitud de autenticación inesperada')
      },
    },
  })
  const screens = []
  t.after(watchSession(client, (access) => screens.push(access)))
  await tick()
  assert.deepEqual(screens, [{ screen: 'login' }])
  const login = await client.auth.signInWithPassword({ email: user.email, password: 'solo-prueba' })
  assert.ifError(login.error)
  await tick()
  assert.deepEqual(screens.at(-1), { screen: 'journal', user })
  const logout = await client.auth.signOut({ scope: 'local' })
  assert.ifError(logout.error)
  assert.equal(screens.at(-1).screen, 'login')
  assert.deepEqual(requests, [
    ['POST', '/auth/v1/token'],
    ['GET', '/auth/v1/user'],
    ['POST', '/auth/v1/logout'],
  ])
})

function simulate(getUser = async () => verified) {
  const screens = []
  let notify
  const auth = {
    getUser,
    onAuthStateChange(callback) {
      notify = callback
      return {
        data: {
          subscription: {
            unsubscribe: () => {
              notify = undefined
            },
          },
        },
      }
    },
  }
  const stop = watchSession({ auth }, (access) => screens.push(access))
  return { notify, stop, screens }
}

test('Sin configuración, sin sesión o con usuario anónimo se exige el login', async () => {
  watchSession(null, ({ screen }) => assert.equal(screen, 'login'))
  const { notify, screens } = simulate()
  notify('INITIAL_SESSION', null)
  notify('SIGNED_IN', { ...session, user: { ...user, is_anonymous: true } })
  await tick()
  assert.deepEqual(screens, [{ screen: 'login' }, { screen: 'login' }])
})

test('Una sesión restaurada requiere validación y renovar el token conserva el diario', async () => {
  const { notify, screens } = simulate()
  notify('INITIAL_SESSION', session)
  assert.deepEqual(screens, [{ screen: 'checking' }])
  await tick()
  notify('TOKEN_REFRESHED', { ...session, access_token: 'renovado' })
  notify('SIGNED_IN', session)
  await tick()
  assert.deepEqual(screens, [{ screen: 'checking' }, { screen: 'journal', user }])
})

test('Una verificación tardía no puede abrir la cuenta después de salir o desmontar la app', async () => {
  for (const logout of [true, false]) {
    const pending = Promise.withResolvers()
    const { notify, stop, screens } = simulate(() => pending.promise)
    notify('INITIAL_SESSION', session)
    await tick()
    if (logout) notify('SIGNED_OUT', null)
    else stop()
    pending.resolve(verified)
    await tick()
    assert.deepEqual(
      screens.map((s) => s.screen),
      logout ? ['checking', 'login'] : ['checking'],
    )
  }
})

test('Un cambio de cuenta invalida la respuesta de la cuenta anterior', async () => {
  const other = { id: 'b' }
  const pending = Promise.withResolvers()
  const { notify, screens } = simulate(async (token) =>
    token === 'otra' ? { data: { user: other }, error: null } : pending.promise,
  )
  notify('INITIAL_SESSION', session)
  await tick()
  notify('SIGNED_IN', { ...session, user: other, access_token: 'otra' })
  await tick()
  pending.resolve(verified)
  await tick()
  assert.deepEqual(
    screens.filter((s) => s.screen === 'journal'),
    [{ screen: 'journal', user: other }],
  )
})

test('Una identidad diferente, una sesión inválida o un fallo de conexión impiden el acceso', async () => {
  for (const [getUser, expected] of [
    [async () => ({ data: { user: { id: 'b' } }, error: null }), 'login'],
    [async () => ({ data: { user: null }, error: { status: 401 } }), 'login'],
    [async () => ({ data: { user: null }, error: { status: 503 } }), 'unavailable'],
    [
      async () => {
        throw Error('Sin conexión')
      },
      'unavailable',
    ],
  ]) {
    const { notify, screens } = simulate(getUser)
    notify('INITIAL_SESSION', session)
    await tick()
    assert.deepEqual(screens, [{ screen: 'checking' }, { screen: expected }])
  }
})

test('Un enlace de recuperación lleva al cambio de contraseña y mantiene cerrado el diario', async () => {
  const { notify, screens } = simulate()
  notify('INITIAL_SESSION', session)
  notify('PASSWORD_RECOVERY', session)
  notify('USER_UPDATED', session)
  await tick()
  assert.deepEqual(screens, [{ screen: 'checking' }, { screen: 'recovery' }])
})

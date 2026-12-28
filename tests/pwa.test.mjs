import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const read = (path, encoding = 'utf8') => readFile(new URL('../' + path, import.meta.url), encoding)
const manifest = JSON.parse(await read('public/manifest.webmanifest'))
const worker = await read('scripts/worker.js')
const origin = 'https://workout.invalid'

test('El manifiesto abre Workout como app y declara iconos del tamaño correcto', async () => {
  assert.equal(manifest.display, 'standalone')
  assert.equal(manifest.start_url, '/')
  assert.equal(manifest.scope, '/')
  assert.equal(manifest.id, '/')
  const html = await read('index.html')
  assert.match(html, /rel="manifest" href="\/manifest.webmanifest"/)
  assert.match(html, /rel="apple-touch-icon"/)
  for (const size of [192, 512]) {
    assert.ok(manifest.icons.some((i) => i.sizes === size + 'x' + size && !i.purpose))
  }
  assert.ok(manifest.icons.some((i) => i.purpose === 'maskable'))
  for (const icon of manifest.icons) {
    const png = await read('public' + icon.src, null)
    assert.equal(png.toString('ascii', 1, 4), 'PNG')
    assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), icon.sizes)
  }
})

test('La instalación usa una invitación por clic, acepta cancelaciones y detecta el modo app', async (t) => {
  const media = Object.assign(new EventTarget(), { matches: false })
  const browser = Object.assign(new EventTarget(), { matchMedia: () => media })
  globalThis.window = browser
  t.after(() => {
    delete globalThis.window
  })
  const { startPwa, requestInstall, usePwa } = await import('../src/services/pwa.ts')
  startPwa(false)
  assert.equal(await requestInstall(), false)
  let calls = 0
  for (const outcome of ['dismissed', 'accepted']) {
    const invite = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: async () => {
        calls++
      },
      userChoice: Promise.resolve({ outcome }),
    })
    browser.dispatchEvent(invite)
    assert.ok(invite.defaultPrevented)
    assert.equal(await requestInstall(), true)
    assert.equal(await requestInstall(), false)
    assert.equal(usePwa.getState().installed, outcome === 'accepted')
  }
  assert.equal(calls, 2)
  media.matches = true
  media.dispatchEvent(new Event('change'))
  const redundant = new Event('beforeinstallprompt', { cancelable: true })
  browser.dispatchEvent(redundant)
  assert.equal(usePwa.getState().prompt, null)
  browser.dispatchEvent(new Event('offline'))
  assert.equal(usePwa.getState().online, false)
  browser.dispatchEvent(new Event('online'))
  assert.equal(usePwa.getState().online, true)
})

// Simulación aislada del service worker. Cualquier acceso de red inesperado falla.
function simulateWorker() {
  const events = {}
  const stored = new Set()
  const removed = []
  const current = 'workout-ui-new'
  const cache = {
    addAll(requests) {
      for (const request of requests) {
        assert.equal(request.cache, 'reload')
        stored.add(new URL(request.url).pathname)
      }
    },
    match: (path) => (stored.has(path) ? path : undefined),
  }
  runInNewContext(worker, {
    CACHE: current,
    FILES: ['/index.html', '/assets/app.js', '/manifest.webmanifest'],
    URL,
    Request: class extends Request {
      constructor(path, init) {
        super(new URL(path, origin), init)
      }
    },
    self: {
      location: { origin },
      addEventListener: (type, callback) => {
        events[type] = callback
      },
      clients: { claim() {} },
    },
    caches: {
      open: async () => cache,
      keys: async () => [current, 'workout-ui-old', 'otra-app'],
      delete: (key) => removed.push(key),
    },
    fetch: () => assert.fail('El servidor está desconectado'),
  })
  function dispatch(type, request) {
    let response
    const capture = (value) => {
      response = value
    }
    events[type]({ waitUntil: capture, respondWith: capture, request })
    return response
  }
  function get(path, mode = 'navigate', method = 'GET') {
    return dispatch('fetch', { url: new URL(path, origin).href, mode, method })
  }
  return { dispatch, get, removed }
}

test('La caché sirve las rutas y los accesos rápidos sin red y solo limpia versiones de Workout', async () => {
  const { dispatch, get, removed } = simulateWorker()
  await dispatch('install')
  await dispatch('activate')
  assert.deepEqual(removed, ['workout-ui-old'])
  const routes = [...(await read('src/App.tsx')).matchAll(/<Route path="(\/[^"]*)"/g)].map(
    (m) => m[1],
  )
  for (const shortcut of manifest.shortcuts) assert.ok(routes.includes(shortcut.url))
  for (const path of [...routes, '/historial/', '/?code=ejemplo']) {
    assert.equal(await get(path), '/index.html')
  }
  assert.equal(await get('/assets/app.js', 'cors'), '/assets/app.js')
})

test('La caché excluye las peticiones de Supabase, datos privados y escrituras', async () => {
  const { dispatch, get } = simulateWorker()
  await dispatch('install')
  assert.equal(get('https://supabase.invalid/index.html'), undefined)
  assert.equal(get('/auth/v1/user'), undefined)
  assert.equal(get('/rest/v1/profiles', 'cors'), undefined)
  assert.equal(get('/assets/app.js?personal=1', 'cors'), undefined)
  assert.equal(get('/index.html', 'cors', 'POST'), undefined)
})

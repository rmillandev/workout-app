/* global CACHE, FILES */
const pages = new Set([
  '/',
  '/index.html',
  '/rutinas',
  '/ejercicios',
  '/historial',
  '/progreso',
  '/entrenar',
])
self.addEventListener('install', (event) => {
  // La instalación es atómica. Un fallo de red deja la versión anterior disponible.
  const requests = FILES.map((path) => new Request(path, { cache: 'reload' }))
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(requests)))
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((n) => n.startsWith('workout-ui-') && n !== CACHE)
            .map((n) => caches.delete(n)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})
self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  const route = url.pathname.replace(/\/$/, '') || '/'
  const page = request.mode === 'navigate' && pages.has(route)
  // Solo se consulta la interfaz incluida en el build. No guardar URL de
  // confirmación, respuestas de Supabase ni datos generados por el usuario.
  const path = page ? '/index.html' : url.pathname
  if (!FILES.includes(path) || (!page && url.search)) return
  event.respondWith(
    caches.open(CACHE).then(async (cache) => (await cache.match(path)) || fetch(request)),
  )
})

const CACHE_NAME = 'cloudbudget-shell-v2'
const SHELL_URLS = [
  '/',
  '/login',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/fonts/poppins-400.woff2',
  '/fonts/poppins-500.woff2',
  '/fonts/poppins-600.woff2',
  '/fonts/poppins-700.woff2',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS)),
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
    ),
  )
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)
  // Nunca cachear respuestas de la API ni peticiones de otro origen con datos del usuario
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api')) return

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached
      return fetch(req).then((response) => {
        if (
          response.ok &&
          (url.pathname.startsWith('/_nuxt/') || url.pathname.startsWith('/fonts/') || SHELL_URLS.includes(url.pathname))
        ) {
          const clone = response.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone))
        }
        return response
      })
    }),
  )
})

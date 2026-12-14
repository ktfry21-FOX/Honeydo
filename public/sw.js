const CACHE_NAME = 'honeydo-v2'
const CORE_PATHS = [
  './',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
  './images/honey-hero.webp',
  './fonts/space-grotesk-variable.woff2',
  './fonts/inter-variable.woff2',
  './fonts/instrument-serif-italic.woff2',
]

function scopeUrl(path) {
  return new URL(path, self.registration.scope).href
}

async function precache() {
  const cache = await caches.open(CACHE_NAME)
  const core = CORE_PATHS.map(scopeUrl)
  await Promise.all(core.map((asset) => cache.add(asset).catch(() => undefined)))

  try {
    const shell = scopeUrl('./')
    const response = await fetch(shell)
    if (response.ok) {
      const copy = response.clone()
      await cache.put(shell, copy)
      const html = await response.text()
      const urls = Array.from(html.matchAll(/(?:src|href)="([^"]+)"/g))
        .map((match) => match[1])
        .filter((url) => !url.startsWith('http') && !url.startsWith('//') && !url.startsWith('data:'))
        .map((url) => new URL(url, self.registration.scope).href)
      await Promise.all(urls.map((url) => cache.add(url).catch(() => undefined)))
    }
  } catch {
    // Offline install is best effort.
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    const shell = scopeUrl('./')
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(shell, copy)).catch(() => undefined)
          return response
        })
        .catch(async () => (await caches.match(shell)) ?? Response.error()),
    )
    return
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached
      return fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, copy))
              .catch(() => undefined)
          }
          return response
        })
        .catch(() => cached ?? Response.error())
    }),
  )
})

const CACHE_NAME = 'dt-money-goals-v1'

const APP_FILES = [
  '/',
  '/index.html',
]

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(APP_FILES)
    })
  )
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys
          .filter(key => key.startsWith('dt-money-goals-') && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    }).then(() => self.clients.claim())
  )
})

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

self.addEventListener('fetch', event => {
  const request = event.request

  if (
    request.method !== 'GET' ||
    new URL(request.url).origin !== self.location.origin
  ) {
    return
  }

  event.respondWith(
    fetch(request)
      .then(response => {
        if (response.ok) {
          const copy = response.clone()

          caches.open(CACHE_NAME).then(cache => {
            cache.put(request, copy)
          })
        }

        return response
      })
      .catch(async () => {
        const cached = await caches.match(request)

        if (cached) return cached

        if (request.mode === 'navigate') {
          return (
            await caches.match('/index.html')
          ) || Response.error()
        }

        return Response.error()
      })
  )
})
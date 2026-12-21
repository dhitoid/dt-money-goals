const CACHE_NAME = 'dt-money-goals-v2'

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

// Menerima Push Notification
self.addEventListener('push', event => {
  let data = {}

  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = {
      title: 'DT COMMAND CENTER',
      body: event.data?.text() || 'Ada pengingat follow-up.',
    }
  }

  const title = data.title || 'DT COMMAND CENTER'

  const options = {
    body: data.body || 'Waktunya follow-up prospek.',
    icon: '/icons/pwa-512x512.png',
    badge: '/icons/pwa-512x512.png',
    tag: data.tag || 'dt-followup',
    data: {
      url: data.url || '/',
      leadId: data.leadId || null,
    },
    renotify: false,
  }

  event.waitUntil(
    self.registration.showNotification(title, options)
  )
})

// Membuka aplikasi saat notifikasi ditekan
self.addEventListener('notificationclick', event => {
  event.notification.close()

  const url = event.notification.data?.url || '/'

  event.waitUntil(
    self.clients.matchAll({
      type: 'window',
      includeUncontrolled: true,
    }).then(clients => {
      for (const client of clients) {
        if ('focus' in client) {
          return client.focus().then(() => client.navigate(url))
        }
      }

      return self.clients.openWindow(url)
    })
  )
})
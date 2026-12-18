import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles.css'

// PWA Service Worker Registration
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js')

      console.log('DT MONEY GOALS PWA aktif:', registration.scope)

      // Periksa pembaruan saat aplikasi dibuka
      await registration.update()

      // Periksa pembaruan saat pengguna kembali ke aplikasi
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          registration.update()
        }
      })

      // Aktifkan Service Worker versi baru
      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing
        if (!newWorker) return

        newWorker.addEventListener('statechange', () => {
          if (
            newWorker.state === 'installed' &&
            navigator.serviceWorker.controller
          ) {
            newWorker.postMessage({ type: 'SKIP_WAITING' })
          }
        })
      })
    } catch (error) {
      console.error('PWA gagal diaktifkan:', error)
    }
  })

  // Muat ulang aplikasi setelah Service Worker baru aktif
  let refreshing = false

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing) return

    refreshing = true
    window.location.reload()
  })
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
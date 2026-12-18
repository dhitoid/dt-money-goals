import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles.css'

// Daftarkan PWA Service Worker
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then(registration => {
        console.log('DT MONEY GOALS PWA aktif:', registration.scope)

        // Periksa pembaruan aplikasi
        registration.update()

        // Periksa versi baru secara berkala saat aplikasi aktif
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            registration.update()
          }
        })

        // Terapkan service worker baru setelah tersedia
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
      })
      .catch(error => {
        console.error('PWA gagal diaktifkan:', error)
      })
  })

  // Muat ulang ketika service worker baru mengambil alih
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
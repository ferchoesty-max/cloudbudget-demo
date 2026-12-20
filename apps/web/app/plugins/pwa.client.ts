export default defineNuxtPlugin(() => {
  if (!import.meta.client || !('serviceWorker' in navigator)) return
  if (location.hostname === 'localhost' || location.hostname === '127.0.0.1' || location.protocol === 'https:') {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  }
})

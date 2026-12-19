// The build supplies a version and a list of static assets for this release.
const CACHE_PREFIX = 'overthinker-shell-'
const indexUrl = new URL('/index.html', self.location.origin).href
const cacheName = CACHE_PREFIX + SHELL_VERSION
const staticAssets = new Set(SHELL_ASSETS.map(path => new URL(path, self.location.origin).href))

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll([...staticAssets].map(url => new Request(url, { cache: 'reload' })))
  ))
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== cacheName)
      .map(name => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return
  const target = request.mode === 'navigate' ? indexUrl : request.url
  if (!staticAssets.has(target)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    return (await cache.match(target)) ?? fetch(request)
  })())
})

self.addEventListener('notificationclick', event => {
  if (!event.notification.tag.startsWith('overthinker-timer-')) return
  event.notification.close()
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const window of windows) {
      if (!window.url.startsWith(self.registration.scope)) continue
      try {
        await window.focus()
        return
      } catch {
        // A tab can close while the notification is being handled.
      }
    }
    await self.clients.openWindow(self.registration.scope)
  })())
})

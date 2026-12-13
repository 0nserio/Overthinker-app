import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../src/service-worker.js', import.meta.url), 'utf8')

function worker(clients) {
  const listeners = new Map()
  runInNewContext(source, {
    URL, SHELL_VERSION: 'stage-1', SHELL_ASSETS: ['/index.html'],
    self: {
      location: { origin: 'https://overthinker.example' },
      registration: { scope: 'https://overthinker.example/' },
      clients,
      addEventListener: (name, callback) => listeners.set(name, callback),
    },
  })
  return listeners
}

test('a notification click focuses an open workspace or opens the app when there are no tabs', async () => {
  let windows = [{ url: 'https://overthinker.example/#reflect', focus: async () => { focused++ } }]
  let focused = 0
  let closed = 0
  const opened = []
  const listeners = worker({
    matchAll: async () => windows,
    openWindow: async url => opened.push(url),
  })
  const click = listeners.get('notificationclick')
  const event = {
    notification: { tag: 'overthinker-timer-123', close: () => { closed++ } },
    waitUntil(task) { this.task = task },
  }
  click(event)
  await event.task
  assert.equal(focused, 1)
  assert.deepEqual(opened, [])
  windows = [{ url: 'https://overthinker.example/#today', focus: async () => { throw new Error('Tab closed') } }]
  click(event)
  await event.task
  assert.equal(closed, 2)
  assert.deepEqual(opened, ['https://overthinker.example/'])
})

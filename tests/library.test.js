import assert from 'node:assert/strict'
import test from 'node:test'
import { libraryTopics } from '../src/data/library.js'
import { isDateKey } from '../src/utils/dates.js'

test('the static Library covers all six topics with original HTTPS sources', () => {
  assert.deepEqual(libraryTopics.map(resource => resource.topic), [
    'Understanding thought patterns',
    'Attention and focus',
    'Stress and balance',
    'Sleep and recovery',
    'Creativity and curiosity',
    'Journaling and self-reflection',
  ])
  assert.equal(new Set(libraryTopics.map(resource => resource.id)).size, libraryTopics.length)
  assert.equal(new Set(libraryTopics.map(resource => resource.url)).size, libraryTopics.length)
  const publishers = new Set(libraryTopics.map(resource => resource.publisher))
  assert.ok(publishers.has('World Health Organization'))
  assert.ok(publishers.has('MedlinePlus'))
  for (const { title, publisher, description, publishedOn, updatedOn, url } of libraryTopics) {
    assert.ok(title.trim() && publisher.trim() && description.trim())
    assert.equal(new URL(url).protocol, 'https:')
    assert.ok(!(publishedOn && updatedOn))
    if (publishedOn || updatedOn) assert.ok(isDateKey(publishedOn ?? updatedOn))
  }
})

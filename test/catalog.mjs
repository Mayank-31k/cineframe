import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import test from 'node:test'
import { catalog } from '../catalog/feed.js'

test('Catalog and local posters survive an upstream outage', async () => {
  const { titles, complete } = await catalog(async () => {
    throw Error('offline')
  })
  assert.equal(complete, false)
  assert.equal(titles.length, 176)
  const backup = JSON.parse(readFileSync('dist/catalog.json'))
  assert.deepEqual(backup.titles, JSON.parse(JSON.stringify(titles)))
  for (const t of titles) assert.ok(existsSync('dist/posters/' + t.id + '.webp'))
})
test('Both charts add new titles and preserve the feature order', async () => {
  const { titles, complete } = await catalog(async (url) => {
    const movie = url.includes('/movie/')
    return Response.json({
      metas: [
        {
          id: movie ? 'tt000001' : 'tt000002',
          name: 'New release',
          type: movie ? 'movie' : 'series',
          released: '2025-06-10',
          imdbRating: '8.7',
        },
      ],
    })
  })
  assert.equal(complete, true)
  assert.equal(titles.length, 178)
  assert.equal(titles[0].name, 'The Batman')
  assert.equal(titles[176].sourceRank, 0)
})

import handler from '../api/search.js'
import { matches } from '../src/shared.js'

async function api(query) {
  const response = {
    headers: {},
    setHeader(key, value) {
      this.headers[key] = value
    },
    status(code) {
      this.code = code
      return this
    },
    json(payload) {
      this.payload = payload
    },
  }
  await handler({ method: 'GET', query }, response)
  return response
}
test('Unicode search never matches everything after removing punctuation', () => {
  const title = { name: 'Amélie', cast: ['홍경'], director: '导演' }
  assert(matches(title, 'amelie'))
  assert(matches(title, '홍경'))
  assert(!matches(title, '기생충'))
  assert(!matches(title, '#'))
})
test('Search safely encodes titles and keeps partial results when TV is down', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert(url.endsWith('search=Rock%20%26%20Roll.json'))
    if (url.includes('/series/')) throw Error('offline')
    const movie = { type: 'movie', name: 'Rock & Roll', id: 'tt1234567', releaseInfo: '1998' }
    return Response.json({ metas: [movie, movie, { ...movie, id: 'bad' }] })
  })
  const { code, payload, headers } = await api({ q: 'Rock & Roll' })
  assert.equal(code, 200)
  assert.equal(payload.partial, true)
  assert.equal(headers['Cache-Control'], 'no-store')
  assert.deepEqual(payload.titles, [
    { id: 'tt1234567', name: 'Rock & Roll', year: 1998, type: 'movie', summary: true },
  ])
})
test('Saved IMDb IDs can resolve to a series without a stored type', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) =>
    Response.json({
      meta: url.includes('/series/')
        ? {
            id: 'tt6077448',
            type: 'series',
            name: 'Sacred Games',
            country: 'India',
            genre: ['Crime'],
            imdbRating: '8.5',
            releaseInfo: '2018–2019',
          }
        : null,
    }),
  )
  const {
    payload: { title },
  } = await api({ id: 'tt6077448' })
  assert.equal(title.type, 'series')
  assert.equal(title.country, 'India')
  assert.equal(title.year, 2018)
  assert.deepEqual(title.genres, ['Crime'])
  assert.equal(title.rating, 8.5)
})
test('Chart uses 50-title pages and a fixed list of genres', async (t) => {
  const fn = t.mock.method(globalThis, 'fetch', async (url) => {
    assert(url.endsWith('/movie/top/genre=Drama&skip=100.json'))
    return Response.json({ metas: [] })
  })
  const response = await api({ type: 'movie', genre: 'Drama', page: '2' })
  assert.equal(response.payload.more, false)
  for (const q of [
    { id: '../movie' },
    { q: 'a'.repeat(101) },
    { type: 'series', page: '-1' },
    { type: 'movie', genre: 'unknown' },
    { q: ['a', 'b'] },
  ]) {
    assert.equal((await api(q)).code, 400)
  }
  assert.equal(fn.mock.calls.length, 1)
})
test('Lookup corrects a mismatched type from the provider search index', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) =>
    Response.json(
      url.includes('/series/')
        ? {}
        : {
            meta: { id: 'tt28238283', name: '3 Idiots', type: 'movie', releaseInfo: '2019' },
          },
    ),
  )
  const result = await api({ id: 'tt28238283', type: 'series' })
  assert.equal(result.payload.title.type, 'movie')
})

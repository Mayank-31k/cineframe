import { validId } from './constants.js'
const kinds = ['movie', 'series']
const clean = (s) =>
  typeof s === 'string' ? s.replaceAll('&apos;', "'").replaceAll('&amp;', '&').trim() : ''
const list = (v) => (Array.isArray(v) ? v : [v]).map(clean).filter(Boolean)

export function normalizeTitle(m, type) {
  if (!validId(m?.id) || !clean(m.name) || m.type !== type) return null
  const year = parseInt(m.year || m.releaseInfo || m.released) || null
  return {
    id: m.id,
    type,
    name: clean(m.name),
    year,
    released: m.released || (year ? String(year) : ''),
    genres: list(m.genres || m.genre),
    country: list(m.country).join(', '),
    description: clean(m.description),
    director: list(m.director).join(', '),
    cast: list(m.cast).slice(0, 5),
    runtime: parseInt(m.runtime) || null,
    rating: Number(m.imdbRating) || null,
    trailer: m.trailers?.find((t) => /^[\w-]{11}$/.test(t.source))?.source,
  }
}

async function read(path) {
  const response = await fetch('https://v3-cinemeta.strem.io/' + path + '.json', {
    signal: AbortSignal.timeout(5800),
  })
  if (response.status === 404 && path.startsWith('meta/')) return { meta: null }
  if (!response.ok) throw Error('Catalog unavailable')
  return response.json()
}

export async function lookup(id, type) {
  // Older watchlists have only an IMDb ID, so resolve the format on the first lookup.
  async function get(kind) {
    const { meta } = await read('meta/' + kind + '/' + id)
    const title = normalizeTitle(meta, kind)
    if (title?.id !== id) throw Error('Unknown title')
    return title
  }
  // Cinemeta may index the same entry under a different type in search.
  if (type) return get(type).catch(() => get(type === 'movie' ? 'series' : 'movie'))
  return Promise.any(kinds.map(get))
}

export async function search(q) {
  if (validId(q)) return { titles: [await lookup(q)] }
  const groups = await Promise.allSettled(
    kinds.map(async (kind) => {
      const { metas } = await read('catalog/' + kind + '/top/search=' + encodeURIComponent(q))
      return metas
        .map((m) => normalizeTitle(m, kind))
        .filter(Boolean)
        .slice(0, 20)
    }),
  )
  const parts = groups.filter((g) => g.status === 'fulfilled').map((g) => g.value)
  if (!parts.length) throw Error('Search unavailable')
  const titles = new Map()
  for (let i = 0; i < 20; i++)
    for (const part of parts) {
      const m = part[i]
      if (m && !titles.has(m.id))
        titles.set(m.id, { id: m.id, name: m.name, type: m.type, year: m.year, summary: true })
    }
  return { titles: [...titles.values()], partial: parts.length !== kinds.length }
}

export async function discover(type, genre, page) {
  const extra = [genre && 'genre=' + encodeURIComponent(genre), page && 'skip=' + page * 50].filter(
    Boolean,
  )
  const { metas } = await read(
    'catalog/' + type + '/top' + (extra.length ? '/' + extra.join('&') : ''),
  )
  return {
    titles: metas.map((m) => normalizeTitle(m, type)).filter(Boolean),
    more: metas.length >= 50,
  }
}

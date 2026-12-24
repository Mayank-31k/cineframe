import { useState, useEffect } from 'react'
import { matches, normalize } from './shared.js'
import { validId } from '../catalog/constants.js'

// Short editorial starting points. Only fetch metadata when a collection is opened.
export const collections = {
  bollywood: [
    'Bollywood',
    'tt1187043 tt0073707 tt0169102 tt5074352 tt2338151 tt12844910 tt15354916 tt0112870 tt8108198 tt0367110 tt0986264 tt0292490 tt1562872 tt1024943 tt3322420 tt2082197 tt2395469 tt23849204',
  ],
  hollywood: [
    'Hollywood',
    'tt0111161 tt0068646 tt0468569 tt0109830 tt1375666 tt0120338 tt0088763 tt0133093 tt0110912 tt0172495 tt0097576 tt0107290',
  ],
  south: [
    'South Indian',
    'tt8178634 tt7838252 tt15327088 tt2631186 tt4849438 tt9389998 tt7466810 tt15097216 tt9263550 tt7019842 tt1821317',
  ],
  korea: [
    'Korean',
    'tt6751668 tt0364569 tt5700672 tt0353969 tt4016934 tt12477480 tt1588170 tt4914580 tt7282468',
  ],
  japan: [
    'Japanese',
    'tt0245429 tt5311514 tt0047478 tt0096283 tt0119698 tt0094625 tt0347149 tt0087544 tt0095327 tt8075192 tt9426210',
  ],
}
const requests = new Map()
async function query(params) {
  const path = '/api/search?' + new URLSearchParams(params)
  const key = params.id || path
  const hit = requests.get(key)
  if (hit?.expires > Date.now()) return hit.promise
  const promise = fetch(path, { signal: AbortSignal.timeout(11000) })
    .then(async (response) => {
      if (!response.ok) throw Error('Catalog unavailable')
      const result = await response.json()
      if (result.partial) requests.delete(key)
      return result
    })
    .catch((error) => {
      requests.delete(key)
      throw error
    })
  if (requests.size >= 320) requests.delete(requests.keys().next().value)
  requests.set(key, { promise, expires: Date.now() + 300000 })
  return promise
}

export function useSearch(term, feed, quick = false) {
  const q = term.trim()
  const enabled = /[\p{L}\p{N}]/u.test(q) && (!quick || [...q].length >= 2)
  const [state, set] = useState({})
  const [version, retry] = useState(0)
  useEffect(() => {
    if (!enabled) return
    let active = true
    const timer = setTimeout(
      () => {
        query({ q })
          .then((result) => {
            if (active) set({ ...result, q, version })
          })
          .catch(() => {
            if (active) set({ q, version, error: true })
          })
      },
      quick ? 300 : 0,
    )
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [q, enabled, quick, version])
  if (!q) return { titles: feed }
  const current = enabled && state.q === q && state.version === version ? state : null
  const local = feed.filter((m) => matches(m, q) || m.id === q)
  const byId = new Map(feed.map((m) => [m.id, m]))
  const found = new Map((current?.titles || []).map((m) => [m.id, byId.get(m.id) || m]))
  for (const m of local) found.set(m.id, m)
  const key = normalize(q)
  const rank = (m) => (normalize(m.name) === key ? 0 : normalize(m.name).startsWith(key) ? 1 : 2)
  return {
    titles: [...found.values()].sort((a, b) => rank(a) - rank(b)),
    loading: enabled && !current,
    error: current?.partial || current?.error,
    retry: () => retry(version + 1),
  }
}

export function useChart(type, genre) {
  const key = type + ':' + genre
  const [state, set] = useState({})
  const current = state.key === key ? state : { key, titles: [], page: 0, more: true }
  const [version, retry] = useState(0)
  useEffect(() => {
    if (!type) return
    let active = true
    const page = current.page
    query({ type, genre, page })
      .then((result) => {
        if (active)
          set({ key, page, titles: [...current.titles, ...result.titles], more: result.more })
      })
      .catch(() => {
        if (active) set({ ...current, error: true })
      })
    return () => {
      active = false
    }
  }, [key, current.page, version])
  return type
    ? {
        ...current,
        loading: !current.error && (state.key !== key || current.pending),
        next: () => set({ ...current, page: current.page + 1, pending: true }),
        retry: () => {
          set({ ...current, pending: true, error: false })
          retry(version + 1)
        },
      }
    : { titles: [] }
}

// Resolve only the IDs being displayed. Shared promises also cover quick back/forward navigation.
export function useTitles(items, byId) {
  const [loaded, set] = useState({})
  const [version, retry] = useState(0)
  const pending = new Map()
  for (const m of items) {
    if (validId(m.id) && !byId[m.id]) pending.set(m.id, m.type)
  }
  const key = JSON.stringify([...pending])
  const [done, finish] = useState('')
  useEffect(() => {
    let active = true
    const queue = JSON.parse(key)
    async function worker() {
      while (active && queue.length) {
        const [id, type] = queue.shift()
        try {
          const { title } = await query(type ? { id, type } : { id })
          if (active) set((prev) => ({ ...prev, [id]: title }))
        } catch {
          /* Unresolved IDs are retried on request. */
        }
      }
    }
    Promise.all(Array.from({ length: Math.min(queue.length, 4) }, worker)).then(() => {
      if (active) finish(key + version)
    })
    return () => {
      active = false
    }
  }, [key, version])
  const unresolved = [...pending.keys()].some((id) => !loaded[id])
  return {
    titles: loaded,
    loading: unresolved && done !== key + version,
    error: unresolved && done === key + version,
    retry: () => retry(version + 1),
  }
}

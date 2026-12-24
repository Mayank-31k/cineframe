import { createContext, useContext } from 'react'
const Context = createContext()
const useApp = () => useContext(Context)
const poster = (m) =>
  m.position == null
    ? 'https://images.metahub.space/poster/medium/' + m.id + '/img'
    : '/posters/' + m.id + '.webp'
const url = (m) => '#/title/' + m.id
export const normalize = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\p{M}]/gu, '')
const info = (m) => [m.year, m.type === 'series' ? 'TV Show' : 'Movie'].filter(Boolean).join(' • ')
export function matches(m, q) {
  const key = normalize(q)
  return !!key && [m.name, ...m.cast, m.director].some((t) => normalize(t).includes(key))
}
export { Context, useApp, poster, info, url }

export function posterFallback(event) {
  const img = event.currentTarget
  if (img.src.includes('/poster/medium/')) img.src = img.src.replace('/medium/', '/small/')
  else if (!img.src.endsWith('/placeholder.svg')) img.src = '/placeholder.svg'
}

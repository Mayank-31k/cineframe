import { genres, validId } from '../catalog/constants.js'
import { discover, lookup, search } from '../catalog/provider.js'

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end()
  const { q, type, id, genre = '', page = '0' } = req.query
  const invalid = () => res.status(400).json({ error: 'Invalid catalog request' })
  if (type !== undefined && !['movie', 'series'].includes(type)) return invalid()
  try {
    let result
    if (id !== undefined) {
      if (!validId(id)) return invalid()
      result = { title: await lookup(id, type) }
    } else if (q !== undefined) {
      if (typeof q !== 'string' || q.length > 100 || !/[\p{L}\p{N}]/u.test(q)) return invalid()
      result = await search(q.trim())
    } else {
      if (
        !type ||
        (genre !== '' && !genres.includes(genre)) ||
        typeof page !== 'string' ||
        !/^\d{1,3}$/.test(page)
      )
        return invalid()
      result = await discover(type, genre, Number(page))
    }
    if (!result.partial) {
      res.setHeader('Cache-Control', 'public, max-age=300')
      res.setHeader(
        'Vercel-CDN-Cache-Control',
        'public, s-maxage=21600, stale-while-revalidate=86400',
      )
    } else res.setHeader('Cache-Control', 'no-store')
    return res.status(200).json(result)
  } catch {
    return res.status(503).json({ error: 'Unable to reach the catalog. Please retry.' })
  }
}

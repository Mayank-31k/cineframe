import { catalog } from '../catalog/feed.js'
export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end()
  const { titles, complete } = await catalog()
  res.setHeader('Cache-Control', 'public, max-age=60')
  res.setHeader(
    'Vercel-CDN-Cache-Control',
    'public, s-maxage=' + (complete ? 21600 : 300) + ', stale-while-revalidate=86400',
  )
  return res.status(200).json({ titles })
}

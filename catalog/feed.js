import { normalizeTitle } from './provider.js'
import seed from './seed.json' with { type: 'json' }

async function chart(kind, request) {
  const res = await request('https://v3-cinemeta.strem.io/catalog/' + kind + '/top.json', {
    signal: AbortSignal.timeout(4000),
  })
  if (!res.ok) throw Error('Chart unavailable')
  const { metas } = await res.json()
  return metas
    .map((m) => normalizeTitle(m, kind))
    .filter((m) => m?.rating && Date.parse(m.released) <= Date.now())
    .map((m, i) => ({ ...m, sourceRank: i }))
}
export function merge(charts) {
  const map = new Map(seed.map((m, i) => [m.id, { ...m, position: i, sourceRank: null }]))
  for (const chart of charts) for (const m of chart) map.set(m.id, { ...map.get(m.id), ...m })
  return [...map.values()].map((m) => {
    const title = JSON.parse(JSON.stringify(m).replaceAll('&apos;', "'").replaceAll('&amp;', '&'))
    if (title.description.endsWith('...')) {
      const last = title.description.slice(0, -3).lastIndexOf('. ')
      title.description =
        last > 75
          ? title.description.slice(0, last + 1)
          : title.description.slice(0, title.description.lastIndexOf(' ')) + '…'
    }
    title.trailer ||= { tt3581920: 'uLtkt8BonwM', tt3566834: 'wJO_vIDZn-I' }[m.id]
    return title
  })
}
export async function catalog(request = fetch) {
  const charts = await Promise.all(
    ['movie', 'series'].map((kind) => chart(kind, request).catch(() => [])),
  )
  return { titles: merge(charts), complete: charts.every((c) => c.length > 0) }
}

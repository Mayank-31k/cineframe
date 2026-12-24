import { build } from 'vite'
import { writeFile } from 'node:fs/promises'
import { merge } from './catalog/feed.js'
await build()
await writeFile('dist/catalog.json', JSON.stringify({titles:merge([])}))

import React from 'react'
import { collections } from './discovery.js'

export function Collections({ selected, query = '', close }) {
  const options = Object.entries(collections).filter(([, [name]]) =>
    name.toLowerCase().includes(query.trim().toLowerCase()),
  )
  if (!options.length) return null
  return (
    <nav className="collections" aria-label="Regional movie picks">
      {!close && !query && (
        <a href="#/movie" aria-current={!selected ? 'page' : undefined}>
          All movies
        </a>
      )}
      {options.map(([key, [name]]) => (
        <a
          href={'#/movie/' + key}
          key={key}
          onClick={close}
          aria-current={selected === key ? 'page' : undefined}
        >
          {name}
        </a>
      ))}
    </nav>
  )
}

export function Status({ request, children = 'Loading titles…' }) {
  if (request.error)
    return (
      <p role="alert" className="catalogStatus">
        Some titles couldn’t load. <button onClick={request.retry}>Retry</button>
      </p>
    )
  if (request.loading)
    return (
      <p role="status" className="catalogStatus">
        {children}
      </p>
    )
  return null
}

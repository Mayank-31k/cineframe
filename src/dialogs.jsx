import { useSearch } from './discovery.js'
import { Collections, Status } from './DiscoveryControls.jsx'
import { Auth } from './auth.jsx'
import React, { useState, useEffect, useRef } from 'react'
import { Search, X, Trash2, Star, ArrowUpRight } from 'lucide-react'
import { useApp, posterFallback, poster, url, info } from './shared.js'

function Find() {
  const { lists, modal } = useApp()
  const [query, set] = useState('')
  const search = useSearch(query, lists.trending, true)
  const found = search.titles
  function submit(e) {
    e.preventDefault()
    if (query.trim()) {
      location.hash = '/search/' + encodeURIComponent(query.trim())
      modal(null)
    }
  }
  return (
    <>
      <form className="searchInput" onSubmit={submit}>
        <Search size={22} />
        <input
          autoFocus
          value={query}
          onChange={(e) => set(e.target.value)}
          placeholder="Search movies and shows…"
          aria-label="Search worldwide"
          maxLength="100"
        />
      </form>
      <Collections query={query} close={() => modal(null)} />
      <h4>{query.trim() ? 'Search results' : 'Trending now'}</h4>
      <Status request={search}>Searching worldwide…</Status>
      {found.slice(0, 6).map((m) => (
        <a key={m.id} className="hit" href={url(m)} onClick={() => modal(null)}>
          <img src={poster(m)} onError={posterFallback} alt="" />
          <div>
            {m.name}
            <small>{info(m)}</small>
          </div>
        </a>
      ))}
      {query.trim() && (!!found.length || query.trim().length === 1 || search.loading) && (
        <button className="allResults" onClick={submit}>
          View all results <ArrowUpRight size={17} />
        </button>
      )}
      {!found.length && !search.loading && !search.error && (
        <p>
          {query.trim().length === 1
            ? 'Press Enter to search for a single character.'
            : 'No results found. Try another title or spelling.'}
        </p>
      )}
    </>
  )
}
function Rate({ m }) {
  const { data, write, modal } = useApp()
  const existing = data.reviews.find((r) => r.mine && r.title === m.id)
  const [rating, setRating] = useState(existing?.score || 0)
  const [over, setOver] = useState(0)
  const [body, setBody] = useState(existing?.body || '')
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function send(remove) {
    setBusy(true)
    const result = await write(
      'titles/' + m.id + (remove ? '/remove' : '/review'),
      { score: rating, body, reviewId: existing?.id },
      remove ? 'Rating removed' : body.trim() ? 'Review saved' : 'Rating saved',
      true,
    )
    if (result === true) modal(null)
    else {
      setError(result)
      setBusy(false)
    }
  }
  return (
    <div className="rate">
      <h2>{m.name}</h2>
      <p>
        Your rating <strong>{over || rating || '–'} / 10</strong>
      </p>
      <div className="stars" onMouseLeave={() => setOver(0)}>
        {Array.from({ length: 10 }, (_, i) => (
          <button
            key={i}
            aria-label={'Rate ' + (i + 1) + ' out of 10'}
            aria-pressed={rating === i + 1}
            onMouseEnter={() => setOver(i + 1)}
            onClick={() => setRating(i + 1)}
          >
            <Star fill={(over || rating) > i ? 'currentColor' : 'none'} />
          </button>
        ))}
      </div>
      <textarea
        aria-label="Review"
        placeholder="Write a review (optional)"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={1500}
        rows={5}
      />
      <small>Reviews are public. Posting as {data.name || 'Guest'}.</small>
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button className="btn primary" disabled={busy || !rating} onClick={() => send(false)}>
          {existing ? 'Save changes' : body.trim() ? 'Post review' : 'Save rating'}
        </button>
        {existing && (
          <button
            className="delete"
            disabled={busy}
            onClick={() => (confirm ? send(true) : setConfirm(true))}
          >
            <Trash2 size={15} />
            {confirm ? 'Confirm delete' : 'Delete'}
          </button>
        )}
      </div>
    </div>
  )
}

export function Dialog({ type, m }) {
  const { modal } = useApp()
  const ref = useRef()
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = ''
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={'dialog-' + type + (type === 'trailer' || type === 'search' ? ' ' + type : '')}
      aria-label={type}
      onCancel={() => modal(null)}
      onClick={(e) => {
        if (e.target === ref.current) modal(null)
      }}
    >
      <div className="inside">
        <button className="close" aria-label="Close" onClick={() => modal(null)}>
          <X size={21} />
        </button>
        {type === 'search' ? (
          <Find />
        ) : type === 'rate' ? (
          <Rate m={m} />
        ) : type === 'trailer' ? (
          <>
            <h2>{m.name} · Trailer</h2>
            <iframe
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
              title={m.name + ' trailer'}
              src={'https://www.youtube-nocookie.com/embed/' + m.trailer + '?autoplay=1'}
            ></iframe>
            <a
              className="switch"
              target="_blank"
              rel="noreferrer"
              href={'https://www.youtube.com/watch?v=' + m.trailer}
            >
              Open on YouTube <ArrowUpRight size={16} />
            </a>
          </>
        ) : (
          <Auth type={type} />
        )}
      </div>
    </dialog>
  )
}

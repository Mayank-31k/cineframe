import { useSearch, useChart, useTitles, collections } from './discovery.js'
import { Collections, Status } from './DiscoveryControls.jsx'
import { validId, genres as chartGenres } from '../catalog/constants.js'
import {
  auth,
  completeEmailLink,
  changeMembership,
  loadMembership,
  memberError,
} from './membership.js'
import React, { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Bookmark,
  Star,
  Play,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  Check,
  Info,
  TrendingUp,
  ArrowUpRight,
  Heart,
  Menu,
  Clapperboard,
  MessageSquare,
  ArrowLeft,
  LogOut,
  Pencil,
  UserRound,
} from 'lucide-react'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import './style.css'

import { Context, useApp, poster, url, posterFallback } from './shared.js'
import { Dialog } from './dialogs.jsx'
const spots = ['tt15239678', 'tt0816692', 'tt1877830', 'tt11280740', 'tt9362722']
const descriptions = [
  'Paul Atreides unites with Chani and the Fremen while on a warpath of revenge against the conspirators who destroyed his family.',
  'With Earth on the brink of collapse, a team of explorers journeys through a wormhole in search of a new home for humanity.',
  'A trail of cryptic clues draws Batman into Gotham’s underworld, where a masked killer is targeting the city’s most powerful figures.',
  'Mark leads a team of office workers whose memories have been surgically divided between their work and personal lives.',
  'Miles Morales travels across the multiverse, where a team of Spider-People challenges everything he knows about being a hero.',
]
const pages = {
  '': 'Home',
  movie: 'Movies',
  series: 'TV Shows',
  community: 'Community',
  watchlist: 'Watchlist',
  trending: 'Trending now',
  recent: 'New releases',
  rated: 'Top rated',
  reviews: 'My ratings & reviews',
  search: 'Search',
  related: 'More like this',
}
const kinds = { '': 'All', movie: 'Movies', series: 'TV Shows' }
const hero = (id) => '/hero/' + id + '.webp'
const score = (m) => m.rating?.toFixed(1) || '–'
const duration = (m) =>
  m.runtime
    ? (m.runtime >= 60 ? Math.floor(m.runtime / 60) + 'h ' : '') +
      (m.runtime % 60 ? (m.runtime % 60) + 'm' : '') +
      (m.type === 'series' ? ' / ep' : '')
    : ''
function Stars({ children }) {
  return (
    <span className="score">
      <Star size={16} strokeWidth={1.6} fill="currentColor" />
      {children}
    </span>
  )
}
function Brand() {
  return (
    <a className="brand" href="#/" aria-label="Cineframe home">
      <img src="/logo.svg" alt="" />
      Cineframe
    </a>
  )
}
function Header({ page }) {
  const { data, modal, write } = useApp()
  const [drop, set] = useState('')
  const header = useRef()
  useEffect(() => {
    const outside = (e) => {
      if (!header.current?.contains(e.target) || e.key === 'Escape') set('')
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', outside)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', outside)
    }
  }, [])
  function open(type) {
    set('')
    modal({ type })
  }
  return (
    <header
      ref={header}
      className={page ? '' : 'over'}
      onClick={(e) => {
        if (e.target.closest('a')) set('')
      }}
    >
      <div className="wrap bar">
        <button
          className="mobileMenu"
          aria-label="Menu"
          onClick={() => set(drop === 'nav' ? '' : 'nav')}
        >
          <Menu />
        </button>
        <Brand />
        <nav className={drop === 'nav' ? 'visible' : ''}>
          {['', 'movie', 'series', 'community'].map((key) => (
            <a key={key} className={page === key ? 'active' : ''} href={'#/' + key}>
              {pages[key]}
            </a>
          ))}
        </nav>
        <button className="searchOpen" onClick={() => open('search')} aria-label="Search">
          <Search size={18} />
          <span>Search movies, shows...</span>
          <kbd>/</kbd>
        </button>
        <a className="savedLink" href="#/watchlist" aria-label="Watchlist">
          <Bookmark size={19} />
          <span>Watchlist</span>
        </a>
        {!data.userId ? (
          <button className="signIn" onClick={() => open('login')}>
            Sign in
          </button>
        ) : (
          <div className="account">
            <button
              className="profile"
              aria-label="Profile"
              aria-expanded={drop === 'me'}
              onClick={() => set(drop === 'me' ? '' : 'me')}
            >
              <span className="avatar">{data.name?.[0].toUpperCase()}</span>
              <ChevronDown size={16} />
            </button>
            {drop === 'me' && (
              <div className="dropdown">
                <strong>{data.name}</strong>
                <button onClick={() => open('profile')}>
                  <UserRound /> Edit profile
                </button>
                <a href="#/reviews">
                  <Star /> My ratings & reviews
                </a>
                <a href="#/watchlist">
                  <Bookmark /> Watchlist
                </a>
                <button
                  onClick={async () => {
                    set('')
                    await write('logout')
                    location.hash = '/'
                  }}
                >
                  <LogOut /> Sign out
                </button>{' '}
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  )
}
function Save({ m, compact = false }) {
  const { data, write } = useApp()
  const saved = data.saved.includes(m.id)
  const label = (saved ? 'Remove from watchlist' : 'Add to watchlist') + ' — ' + m.name
  return (
    <button
      onClick={() =>
        write(
          'titles/' + m.id + '/save',
          { on: !saved },
          saved ? 'Removed from watchlist' : 'Added to watchlist',
        )
      }
      title={label}
      aria-label={label}
      aria-pressed={saved}
      className={(compact ? 'quick' : 'btn glass') + (saved ? ' on' : '')}
    >
      {compact ? (
        <Bookmark fill={saved ? 'currentColor' : 'none'} size={19} />
      ) : (
        <>
          {saved ? <Check size={20} /> : <Plus size={20} />} {saved ? 'In watchlist' : 'Watchlist'}
        </>
      )}
    </button>
  )
}
function Trailer({ m }) {
  const { modal } = useApp()
  if (!m.trailer) return null
  return (
    <button className="btn primary" onClick={() => modal({ type: 'trailer', m })}>
      <Play size={17} fill="currentColor" />
      Watch trailer
    </button>
  )
}
function Meta({ m }) {
  const dune = m.id === spots[0]
  return (
    <div className="meta">
      <a
        title="IMDb rating"
        href={'https://www.imdb.com/title/' + m.id + '/'}
        target="_blank"
        rel="noreferrer"
      >
        <Stars>{score(m)}</Stars>
      </a>
      <i />
      {m.year}
      {m.runtime && (
        <>
          <i />
          {duration(m)}
        </>
      )}
      {(dune || !!m.genres.length) && (
        <>
          <i />
          {dune ? 'Sci-Fi, Adventure' : m.genres.slice(0, 2).join(', ')}
        </>
      )}
    </div>
  )
}
function Arrow({ next, action, label, disabled }) {
  return (
    <button
      className="arrow"
      disabled={disabled}
      aria-label={(next ? 'Next ' : 'Previous ') + label}
      onClick={action}
    >
      {next ? <ChevronRight /> : <ChevronLeft />}
    </button>
  )
}
function Hero() {
  const { byId } = useApp()
  const [index, setIndex] = useState(0)
  const m = byId[spots[index]]
  const touch = useRef(0)
  const move = (delta) => setIndex((index + delta + spots.length) % spots.length)
  return (
    <section
      className={'hero hero' + index}
      aria-label="Spotlight"
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        let d = touch.current - e.changedTouches[0].clientX
        if (Math.abs(d) > 65) move(d > 0 ? 1 : -1)
      }}
    >
      <a href={url(m)} className="scene" aria-label={'Details for ' + m.name}>
        <img key={m.id} src={hero(m.id)} alt="" fetchPriority="high" />
      </a>
      <div className="wrap heroInner">
        <div className="heroCopy" key={index}>
          <div className="eyebrow">
            <b />
            In the spotlight
          </div>
          <h1 className={'heroTitle title' + index}>
            <a href={url(m)}>{index === 0 ? <img src="/hero/dune.png" alt={m.name} /> : m.name}</a>
          </h1>
          <Meta m={m} />
          <p>{descriptions[index]}</p>
          <div className="actions">
            <Trailer m={m} />
            <Save m={m} />
            <a
              className="more glass"
              title="Movie details & reviews"
              aria-label="Details and reviews"
              href={url(m)}
            >
              <Info size={21} />
            </a>
          </div>
        </div>
        <div className="reel">
          <Arrow label="spotlight" action={() => move(-1)} />
          {spots.map((id, i) => (
            <button
              key={id}
              aria-label={'Feature ' + byId[id].name}
              aria-pressed={index === i}
              onClick={() => setIndex(i)}
            >
              <img src={hero(id)} alt="" />
            </button>
          ))}
          <Arrow next label="spotlight" action={() => move(1)} />
        </div>
      </div>
    </section>
  )
}
function Card({ m, priority }) {
  return (
    <article className="card">
      <a href={url(m)}>
        <div className="poster">
          <img
            loading={priority ? 'eager' : 'lazy'}
            src={poster(m)}
            onError={posterFallback}
            alt=""
          />
        </div>
        <h3 title={m.name}>{m.name}</h3>
        <div className="mini">
          <Stars>{score(m)}</Stars>
          <i />
          {m.year}
          <i />
          {kinds[m.type].slice(0, -1)}
        </div>
      </a>
      <Save m={m} compact />
    </article>
  )
}
function Tabs({ value, change }) {
  return (
    <div className="tabs">
      {Object.keys(kinds).map((k) => (
        <button key={k} aria-pressed={value === k} onClick={() => change(k)}>
          {kinds[k]}
        </button>
      ))}
    </div>
  )
}
function Rail({ id, list, heading, filter = false }) {
  const [kind, setKind] = useState('')
  const [prev, setPrev] = useState(false)
  const [next, setNext] = useState(true)
  const ref = useRef()
  function measure() {
    const el = ref.current
    if (el) {
      setPrev(el.scrollLeft > 2)
      setNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 2)
    }
  }
  useEffect(() => {
    ref.current.scrollLeft = 0
    measure()
    const resize = new ResizeObserver(measure)
    resize.observe(ref.current)
    return () => resize.disconnect()
  }, [kind, list.length])
  function shift(d) {
    const el = ref.current
    if (el.children.length < 2) return
    el.scrollBy({
      left:
        d *
        (el.children[1].offsetLeft - el.children[0].offsetLeft) *
        Math.max(1, Math.floor(el.clientWidth / el.children[0].clientWidth) - 1),
      behavior: 'smooth',
    })
  }
  return (
    <section className="rail">
      <div className="sectionHead">
        <h2>
          {id === 'trending' && <TrendingUp className="trend" size={27} strokeWidth={2.4} />}
          {heading || pages[id]}
        </h2>
        {filter && <Tabs value={kind} change={setKind} />}
        <a className="view" href={'#/' + id + '/' + kind}>
          View all <ArrowUpRight size={16} />
        </a>
        <div className="arrows">
          <Arrow label={id} disabled={!prev} action={() => shift(-1)} />
          <Arrow next label={id} disabled={!next} action={() => shift(1)} />
        </div>
      </div>
      <div className="row" ref={ref} onScroll={measure}>
        {list
          .filter((m) => !kind || m.type === kind)
          .slice(0, 18)
          .map((m, i) => (
            <Card key={m.id} m={m} priority={i < 6 && id === 'trending'} />
          ))}
      </div>
    </section>
  )
}
function Empty({ title, children }) {
  return (
    <div className="empty">
      <Clapperboard size={32} />
      <h3>{title}</h3>
      <p>{children}</p>
      <a href="#/" className="btn glass">
        Explore titles
      </a>
    </div>
  )
}
function Reviews({ list, showTitle = false }) {
  const { write, byId, modal, data } = useApp()
  return (
    <div className="reviews">
      {list.map((r) => {
        const m = byId[r.title] || { id: r.title, name: r.title }
        return (
          <article key={r.id} className="review">
            {showTitle && (
              <a className="reviewPoster" href={url(m)}>
                <img src={poster(m)} onError={posterFallback} alt={m.name} />
              </a>
            )}
            <div className="reviewText">
              {showTitle && (
                <a className="reviewTitle" href={url(m)}>
                  {m.name}
                </a>
              )}
              <div className="reviewTop">
                <strong>
                  {r.name || 'Guest'}
                  {r.mine ? ' (you)' : ''}
                </strong>
                <span>
                  {new Date(r.updated).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </span>
                <Stars>{r.score}/10</Stars>
              </div>
              {r.body && <p>{r.body}</p>}
              <div className="reviewFoot">
                {r.body && (
                  <button
                    aria-label="Like review"
                    aria-pressed={!!r.liked}
                    onClick={() => write('likes/' + r.id, { on: !r.liked })}
                  >
                    <Heart size={16} fill={r.liked ? 'currentColor' : 'none'} />
                    {r.likes}
                  </button>
                )}
                {!!r.mine && (
                  <button onClick={() => modal({ type: data.userId ? 'rate' : 'login', m })}>
                    <Pencil size={14} />
                    Edit
                  </button>
                )}
              </div>
            </div>
          </article>
        )
      })}
    </div>
  )
}
function Community({ mine }) {
  const { data } = useApp()
  const list = data.reviews.filter((r) => (mine ? r.mine : r.body))
  const [sort, set] = useState('Latest')
  if (sort === 'Most liked') list.sort((a, b) => b.likes - a.likes)
  return (
    <main className="wrap content narrow">
      <div className="sectionHead">
        <h1>{mine ? 'My ratings & reviews' : 'Community reviews'}</h1>
        <select value={sort} onChange={(e) => set(e.target.value)} aria-label="Order reviews">
          <option>Latest</option>
          <option>Most liked</option>
        </select>
      </div>
      {list.length ? (
        <Reviews list={list} showTitle />
      ) : (
        <Empty title={mine ? 'No ratings yet' : 'Be the first to review'}>
          Choose a movie or TV show and share your take.
        </Empty>
      )}
    </main>
  )
}
function recommendations(titles, m) {
  return titles
    .filter((t) => t.id !== m.id && t.type === m.type)
    .sort((a, b) => common(b) - common(a))
  function common(t) {
    return t.genres.filter((g) => m.genres.includes(g)).length
  }
}
function Detail({ m }) {
  const { data, lists, modal } = useApp()
  const ratings = data.reviews.filter((r) => r.title === m.id)
  const my = ratings.find((r) => r.mine)
  const list = ratings.filter((r) => r.body)
  const related = recommendations(lists.trending, m)
  const avg = ratings.length
    ? (ratings.reduce((s, r) => s + r.score, 0) / ratings.length).toFixed(1)
    : null
  function rate() {
    modal({ type: data.userId ? 'rate' : 'login', m })
  }
  return (
    <main className="wrap content detail">
      <button
        className="back"
        onClick={() => (history.state?.visited ? history.back() : (location.hash = '/'))}
      >
        <ArrowLeft size={17} />
        Back
      </button>
      <div className="detailTop">
        <img className="bigPoster" src={poster(m)} onError={posterFallback} alt={m.name} />
        <div>
          <span className="eyebrow">{m.type === 'movie' ? 'Movie' : 'TV Show'}</span>
          <h1>{m.name}</h1>
          <Meta m={m} />
          <p>{m.id === spots[0] ? descriptions[0] : m.description}</p>
          {m.country && (
            <p className="credits">
              <b>Country</b> {m.country}
            </p>
          )}
          {m.director && (
            <p className="credits">
              <b>Director</b> {m.director}
            </p>
          )}
          {!!m.cast.length && (
            <p className="credits">
              <b>Cast</b> {m.cast.join(', ')}
            </p>
          )}
          <p className="credits">
            <b>IMDb</b> {score(m)} / 10
          </p>
          <div className="actions">
            <button className="btn primary" onClick={rate}>
              <Star size={18} />
              {my ? 'Your rating · ' + my.score + '/10' : 'Rate & review'}
            </button>
            <Save m={m} />
            {m.trailer && (
              <button className="btn glass" onClick={() => modal({ type: 'trailer', m })}>
                <Play size={15} fill="currentColor" />
                Trailer
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="sectionHead">
        <h2>Community reviews</h2>
        <span className="count">
          {avg
            ? avg + ' / 10 · ' + ratings.length + ' rating' + (ratings.length === 1 ? '' : 's')
            : 'No ratings yet'}
        </span>
      </div>
      {list.length ? (
        <Reviews list={list} />
      ) : (
        <button className="first" onClick={rate}>
          <MessageSquare size={19} /> Be the first to write a review
        </button>
      )}
      <Rail list={related} id={'related/' + m.id} heading="More like this" />
    </main>
  )
}
function Browse({ page, param }) {
  const { lists, data, byId, modal } = useApp()
  const source = page === 'related' && Object.hasOwn(byId, param) ? byId[param] : null
  const [type, setType] = useState(
    ['movie', 'series'].includes(page) ? page : page === 'search' || source ? '' : param,
  )
  const [genre, setGenre] = useState('')
  const [sort, setSort] = useState('')
  const [limit, setLimit] = useState(12)
  const collection =
    page === 'movie' && Object.hasOwn(collections, param) ? collections[param] : null
  const browsing = !collection && ['movie', 'series'].includes(page)
  const search = useSearch(page === 'search' ? param : '', lists.trending)
  const chart = useChart(browsing ? page : '', genre)
  const matches = page === 'search' ? search.titles : []
  const visible = type || genre || sort ? matches : matches.slice(0, limit)
  const picks = collection ? collection[1].split(' ').map((id) => ({ id, type: 'movie' })) : []
  const details = useTitles(collection ? picks : visible.filter((m) => m.summary), byId)
  const genres = browsing
    ? chartGenres
    : [
        ...new Set([
          ...chartGenres,
          ...data.titles.flatMap((m) => m.genres),
          ...Object.values(details.titles).flatMap((m) => m.genres),
        ]),
      ].sort()
  let initial = lists[page] || lists.trending
  if (source) initial = recommendations(lists.trending, source)
  if (page === 'watchlist') initial = data.saved.map((id) => byId[id]).filter(Boolean)
  if (page === 'search') initial = visible.map((m) => byId[m.id] || details.titles[m.id] || m)
  if (collection) initial = picks.map((m) => byId[m.id] || details.titles[m.id]).filter(Boolean)
  if (browsing) {
    const merged = new Map(lists.trending.map((m) => [m.id, m]))
    for (const title of chart.titles) if (!merged.has(title.id)) merged.set(title.id, title)
    initial = [...merged.values()]
  }
  const busy = [details, chart, search].some((r) => r.loading || r.error)
  if (page === 'watchlist' && !data.userId)
    return (
      <main className="wrap content">
        <h1>Watchlist</h1>
        <div className="empty">
          <Bookmark size={32} />
          <h3>Save titles for later</h3>
          <p>Sign in to keep your private watchlist across devices.</p>
          <button className="btn primary" onClick={() => modal({ type: 'login' })}>
            Sign in
          </button>
        </div>
      </main>
    )
  let results = initial.filter(
    (m) => (!type || m.type === type) && (!genre || m.genres?.includes(genre)),
  )
  if (sort === 'rating') results.sort((a, b) => b.rating - a.rating)
  if (sort === 'date') results.sort((a, b) => Date.parse(b.released) - Date.parse(a.released))
  if (sort === 'name') results.sort((a, b) => a.name.localeCompare(b.name))
  return (
    <main className="wrap content">
      <h1>
        {source
          ? 'More like ' + source.name
          : page === 'search'
            ? 'Results for “' + param + '”'
            : collection
              ? collection[0] + ' picks'
              : pages[page]}
      </h1>
      {page === 'movie' && <Collections selected={collection ? param : ''} />}
      {page === 'search' && <Collections query={param} />}
      <div className="filters">
        {!source && !['movie', 'series'].includes(page) && <Tabs value={type} change={setType} />}
        <select aria-label="Genre" value={genre} onChange={(e) => setGenre(e.target.value)}>
          <option value="">All genres</option>
          {genres.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
        <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="">
            {source || page === 'search'
              ? 'Best match'
              : collection
                ? 'Featured'
                : page === 'watchlist'
                  ? 'Last added'
                  : pages[page] === 'Top rated'
                    ? 'Top rated'
                    : page === 'recent'
                      ? 'Newest first'
                      : 'Trending'}
          </option>
          {page !== 'rated' && <option value="rating">Top rated</option>}
          {page !== 'recent' && <option value="date">Newest first</option>}
          <option value="name">Title A–Z</option>
        </select>
      </div>
      <Status request={search}>Searching worldwide…</Status>
      <Status request={details}>Loading movie and show details…</Status>
      {results.length ? (
        <div className="grid">
          {results.map((m) => (
            <Card m={m} key={m.id} />
          ))}
        </div>
      ) : busy || (page === 'watchlist' && data.saved.length && !initial.length) ? null : page ===
          'watchlist' && !data.saved.length ? (
        <Empty title="Your watchlist is empty">
          Use the bookmark on any poster to save it here.
        </Empty>
      ) : (
        <Empty title="No matching titles">Try a different genre, title or cast member.</Empty>
      )}
      <Status request={chart} />
      {((chart.more && !chart.loading && !chart.error) || visible.length < matches.length) && (
        <button
          className="btn glass moreTitles"
          onClick={browsing ? chart.next : () => setLimit(limit + 12)}
        >
          Load more <ChevronDown size={16} />
        </button>
      )}
    </main>
  )
}
const empty = { name: null, userId: null, email: '', reviews: [], activity: {}, saved: [] }
const callback = completeEmailLink().catch(() => 'expired')
function App() {
  const [data, setData] = useState(null)
  const [route, setRoute] = useState(location.hash)
  const [dialog, modal] = useState(null)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const timer = useRef()
  const version = useRef(0)
  function notify(msg) {
    setToast(msg)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setToast(''), 2400)
  }
  const catalog = useRef(null)
  async function refresh() {
    const seq = ++version.current
    if (!catalog.current || Date.now() - catalog.current.time > 300000) {
      const getCatalog = async (url) => {
        const r = await fetch(url, { signal: AbortSignal.timeout(6500) })
        if (!r.ok) throw Error('Cannot load catalog')
        const payload = await r.json()
        if (!payload.titles?.length) throw Error('Empty catalog')
        return payload
      }
      const { titles } = await getCatalog('/api/state').catch(() => getCatalog('/catalog.json'))
      catalog.current = { titles, time: Date.now() }
    }
    let member = empty
    let warning = ''
    try {
      member = await loadMembership()
    } catch {
      warning = 'Community features are temporarily unavailable. Please try again.'
    }
    if (seq === version.current) {
      const titles = catalog.current.titles
      setData({ ...member, titles })
      setError(warning)
    }
  }
  async function write(path, body = {}, message, inline = false) {
    if (!data.userId) {
      modal({ type: 'login' })
      return false
    }
    try {
      await changeMembership(path, body, data.userId)
      await refresh()
      if (message) notify(message)
      return true
    } catch (e) {
      const msg = memberError(e)
      if (!inline) notify(msg)
      return msg
    }
  }
  useEffect(() => {
    function nav() {
      setRoute(location.hash)
      modal(null)
      window.scrollTo(0, 0)
      history.replaceState({ visited: true }, '')
    }
    function key(e) {
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !document.querySelector('dialog')) {
        e.preventDefault()
        modal({ type: 'search' })
      }
    }
    function poll() {
      if (!document.hidden) refresh().catch(() => setError('Unable to connect to Cineframe.'))
    }
    const {
      data: { subscription },
    } = auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        ++version.current
        setData((old) => (old ? { ...old, ...empty } : old))
        modal(null)
      }
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED')
        setTimeout(poll, 0)
    })
    callback.then((action) => {
      if (action === 'reset' || action === 'expired') modal({ type: action })
      if (action === 'confirmed') notify('Email confirmed. You’re signed in.')
      poll()
    })
    const interval = setInterval(poll, 20000)
    window.addEventListener('hashchange', nav)
    window.addEventListener('keydown', key)
    window.addEventListener('focus', poll)
    return () => {
      subscription.unsubscribe()
      clearInterval(interval)
      window.removeEventListener('hashchange', nav)
      window.removeEventListener('keydown', key)
      window.removeEventListener('focus', poll)
    }
  }, [])
  const [, page = '', raw = ''] = route.split('/')
  let param
  try {
    param = decodeURIComponent(raw)
  } catch {
    param = ''
  }
  const feed = Object.fromEntries((data?.titles || []).map((m) => [m.id, m]))
  const resolveRoute = ['title', 'related'].includes(page) && validId(param)
  const requested = resolveRoute ? [param] : []
  if (page === 'watchlist') requested.push(...(data?.saved || []))
  if (data && (!page || page === 'community' || page === 'reviews')) {
    const reviews = data.reviews.filter((r) => (page === 'reviews' ? r.mine : r.body))
    requested.push(...(page ? reviews : reviews.slice(0, 3)).map((r) => r.title))
  }
  const details = useTitles(data ? requested.map((id) => ({ id })) : [], feed)
  const byId = { ...details.titles, ...feed }
  if (!data)
    return (
      <div className="loading">
        {error ? (
          <>
            <p>{error}</p>
            <button onClick={() => location.reload()}>Retry</button>
          </>
        ) : (
          <img src="/logo.svg" alt="Loading Cineframe" />
        )}
      </div>
    )
  // Start with a programming selection. Recent activity and provider charts fill the remaining slots.
  const rank = (m) =>
    (data.activity[m.id] || 0) * 500 +
    (m.position != null && m.position < 6
      ? 200 - m.position
      : m.sourceRank != null
        ? 100 - m.sourceRank
        : 0 - (m.position ?? 999))
  const trending = [...data.titles].sort((a, b) => rank(b) - rank(a))
  const lists = {
    trending,
    recent: [...trending].sort((a, b) => Date.parse(b.released) - Date.parse(a.released)),
    rated: [...trending].sort((a, b) => b.rating - a.rating),
  }
  const latest = data.reviews.filter((r) => r.body).slice(0, 3)
  return (
    <Context.Provider value={{ data, byId, lists, modal, write, refresh, notify }}>
      <Header page={page} />
      {error && (
        <div className="warning" role="alert">
          {error}
          <button onClick={refresh}>Retry</button>
        </div>
      )}
      {(page === 'watchlist' || page === 'reviews' || page === 'community') && (
        <div className="wrap">
          <Status request={details} />
        </div>
      )}
      {resolveRoute && !Object.hasOwn(byId, param) ? (
        <main className="wrap content">
          <Status request={details}>Loading title…</Status>
        </main>
      ) : !page ? (
        <main>
          <Hero />
          <div className="wrap home">
            <Rail id="trending" list={trending} filter />
            <Rail id="recent" list={lists.recent} filter />
            {latest.length > 0 && (
              <section className="rail">
                <div className="sectionHead">
                  <h2>Latest reviews</h2>
                  <a className="view" href="#/community">
                    View all <ArrowUpRight size={16} />
                  </a>
                </div>
                <Reviews list={latest} showTitle />
              </section>
            )}
            <Rail id="rated" list={lists.rated} filter />
          </div>
        </main>
      ) : page === 'title' && Object.hasOwn(byId, param) ? (
        <Detail key={param} m={byId[param]} />
      ) : ['reviews', 'community'].includes(page) ? (
        <Community mine={page === 'reviews'} key={page} />
      ) : Object.hasOwn(pages, page) ? (
        <Browse page={page} param={param} key={route} />
      ) : (
        <Empty title="Page not found" />
      )}
      <footer className="wrap">
        <Brand />
        <span>
          Catalog via{' '}
          <a href="https://www.stremio.com/" target="_blank" rel="noreferrer">
            Cinemeta
          </a>{' '}
          · IMDb ratings · Artwork via MetaHub & TMDB
        </span>
      </footer>
      {dialog && <Dialog key={dialog.type} {...dialog} />}
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </Context.Provider>
  )
}
createRoot(document.getElementById('root')).render(<App />)

import { createClient } from '@supabase/supabase-js'
import { supabaseUrl, publishableKey } from './config.js'

export const client = createClient(supabaseUrl, publishableKey, {
  auth: {
    flowType: 'pkce',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
})
export const auth = client.auth
export const returnUrl = new URL('/', window.location.origin).href
export async function result(request) {
  const { data, error } = await request
  if (error) throw error
  return data
}

export async function completeEmailLink() {
  const url = new URL(location.href)
  const code = url.searchParams.get('code')
  if (!code && !url.searchParams.has('error') && !url.hash.startsWith('#error=')) return null
  try {
    if (!code) throw Error('That link is invalid or has expired.')
    const { redirectType } = await result(auth.exchangeCodeForSession(code))
    return redirectType === 'recovery' ? 'reset' : 'confirmed'
  } finally {
    history.replaceState(null, '', '/')
  }
}

async function getProfile(user) {
  const find = () =>
    result(client.from('profiles').select('handle').eq('id', user.id).maybeSingle())
  const existing = await find()
  if (existing) return existing.handle
  // A preferred handle is display text only. Ownership is always derived by Postgres.
  const wanted = user.user_metadata?.handle
  const fallback = 'Viewer_' + crypto.randomUUID().slice(0, 10).replace('-', '')
  for (const handle of [wanted, fallback]) {
    if (!handle || !/^[a-zA-Z0-9_]{3,24}$/.test(handle)) continue
    const { error } = await client.from('profiles').insert({ handle })
    if (!error) return handle
    if (error.code !== '23505') throw error
    const concurrent = await find()
    if (concurrent) return concurrent.handle
  }
  throw Error('Could not reserve a display name. Please try again.')
}
export async function loadMembership() {
  const { session } = await result(auth.getSession())
  const user = session?.user
  const [name, saved, rows] = await Promise.all([
    user ? getProfile(user) : null,
    user
      ? result(client.from('watchlist').select('title').order('created_at', { ascending: false }))
      : [],
    result(client.from('community').select('*').order('updated_at', { ascending: false })),
  ])
  const reviews = rows.map((r) => ({ ...r, updated: Date.parse(r.updated_at) }))
  const activity = {}
  for (const r of reviews)
    if (r.updated > Date.now() - 604800000)
      activity[r.title] = (activity[r.title] || 0) + 1 + Number(r.likes)
  return {
    name,
    userId: user?.id || null,
    email: user?.email || '',
    saved: saved.map((m) => m.title),
    reviews,
    activity,
  }
}
export async function changeMembership(path, input, uid) {
  if (path === 'logout') return result(auth.signOut({ scope: 'local' }))
  const { session } = await result(auth.getSession())
  if (!uid || uid !== session?.user.id) throw Error('Please sign in again.')
  const [kind, id, action] = path.split('/')
  if (kind === 'profile')
    return result(
      client.from('profiles').update({ handle: input.handle }).eq('id', uid).select('id').single(),
    )
  if (kind === 'likes') {
    const likes = client.from('likes')
    return result(
      input.on
        ? likes.insert({ review_id: id })
        : likes.delete().eq('user_id', uid).eq('review_id', id),
    )
  }
  if (action === 'save') {
    const list = client.from('watchlist')
    return result(
      input.on ? list.insert({ title: id }) : list.delete().eq('user_id', uid).eq('title', id),
    )
  }
  const reviews = client.from('reviews')
  if (action === 'remove') return result(reviews.delete().eq('user_id', uid).eq('title', id))
  if (action === 'review') {
    const fields = { score: input.score, body: input.body.trim() }
    if (input.reviewId)
      return result(
        reviews.update(fields).eq('id', input.reviewId).eq('user_id', uid).select('id').single(),
      )
    return result(reviews.insert({ ...fields, title: id }))
  }
  throw Error('Unknown action')
}
export function memberError(error) {
  if (error.code === '23505')
    return 'That entry already exists. Try a different name or refresh this page.'
  if (error.status === 429 || error.code === 'over_email_send_rate_limit')
    return 'Too many attempts. Please wait before trying again.'
  if (error.code === 'email_not_confirmed') return 'Confirm your email before signing in.'
  if (error.code === 'invalid_credentials') return 'Incorrect email or password.'
  if (error.code === 'email_address_not_authorized')
    return 'Email delivery is restricted on this site. Please contact the site owner.'
  if (error.code === '42501') return 'Please sign in again to make changes.'
  if (error.message?.includes('fetch')) return 'Connection interrupted. Please try again.'
  return error.message || 'Please try again.'
}

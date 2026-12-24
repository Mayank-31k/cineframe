import React, { useState } from 'react'
import { MailCheck, Eye, EyeOff } from 'lucide-react'
import { useApp } from './shared.js'
import { auth, result, memberError, returnUrl } from './membership.js'

const labels = {
  login: ['Sign in', 'Sign in to save titles, rate movies and join the conversation.', 'Sign in'],
  register: [
    'Create account',
    'Build a private watchlist and share reviews under your public name.',
    'Create account',
  ],
  forgot: [
    'Forgot password?',
    'Enter your email to request a password reset link.',
    'Send reset link',
  ],
  reset: ['Set a new password', 'Use at least 10 characters.', 'Update password'],
  profile: ['Your profile', 'Your public name appears on your reviews.', 'Save changes'],
  expired: [
    'Link unavailable',
    'Request a new link. Open it in the same browser where you started.',
    'Back to sign in',
  ],
}
export function Auth({ type }) {
  const { data, modal, notify, write, refresh } = useApp()
  const [email, setEmail] = useState('')
  const [visible, show] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [resent, setResent] = useState(false)
  const [heading, copy, submitLabel] = labels[type]
  const login = type === 'login'
  const register = type === 'register'
  const profile = type === 'profile'
  const needsPassword = register || login || type === 'reset'
  const [unconfirmed, setUnconfirmed] = useState(false)
  const open = (type) => modal({ type })
  async function resend() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await result(
        auth.resend({
          type: 'signup',
          email: email.trim(),
          options: { emailRedirectTo: returnUrl },
        }),
      )
      setResent(true)
      setSent(true)
    } catch (e) {
      setError(memberError(e))
    } finally {
      setBusy(false)
    }
  }
  async function submit(e) {
    e.preventDefault()
    if (busy) return
    const { password, confirm, handle } = Object.fromEntries(new FormData(e.currentTarget))
    setBusy(true)
    setError('')
    setUnconfirmed(false)
    const address = email.trim()
    try {
      if (type === 'expired') return open('login')
      if (profile) {
        const saved = await write('profile', { handle }, 'Profile updated', true)
        if (saved !== true) throw Error(saved)
      } else if (login) {
        await result(auth.signInWithPassword({ email: address, password }))
        notify('Signed in')
      } else if (register) {
        const { session } = await result(
          auth.signUp({
            email: address,
            password,
            options: { data: { handle }, emailRedirectTo: returnUrl },
          }),
        )
        if (!session) return setSent(true)
        notify('Account created')
      } else if (type === 'forgot') {
        await result(auth.resetPasswordForEmail(address, { redirectTo: returnUrl }))
        return setSent(true)
      } else if (type === 'reset') {
        if (password !== confirm) throw Error('Passwords must match.')
        await result(auth.updateUser({ password }))
        notify('Password updated')
      }
      await refresh()
      modal(null)
    } catch (e) {
      setError(memberError(e))
      setUnconfirmed(e.code === 'email_not_confirmed')
    } finally {
      setBusy(false)
    }
  }
  if (sent)
    return (
      <div className="auth">
        <MailCheck color="var(--accent)" size={33} />
        <h2>Check your inbox</h2>
        <p>
          If eligible, <b>{email}</b> will receive a{' '}
          {type === 'forgot' ? 'password reset' : 'confirmation'} link. Open it in this browser.
        </p>
        {error && <p role="alert">{error}</p>}
        <button className="btn primary" onClick={() => open('login')}>
          Back to sign in
        </button>
        {type !== 'forgot' && (
          <button className="switch" disabled={busy || resent} onClick={resend}>
            {resent ? 'Confirmation resent' : 'Resend confirmation'}
          </button>
        )}
      </div>
    )
  return (
    <form className="auth" onSubmit={submit}>
      <h2>{heading}</h2>
      <p>{copy}</p>
      {profile && <p className="profileAddress">{data.email}</p>}
      {(register || profile) && (
        <label>
          Public name
          <input
            autoFocus
            required
            type="text"
            name="handle"
            autoComplete="nickname"
            pattern="[A-Za-z0-9_]{3,24}"
            title="Use 3 to 24 letters, numbers or underscores"
            minLength={3}
            maxLength={24}
            placeholder="Letters, numbers and underscores"
            defaultValue={data.name || ''}
          />
        </label>
      )}
      {(login || register || type === 'forgot') && (
        <label>
          Email address
          <input
            autoFocus={!register}
            type="email"
            autoComplete="email"
            name="email"
            required
            maxLength={254}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              setUnconfirmed(false)
            }}
            placeholder="you@example.com"
          />
        </label>
      )}
      {needsPassword && (
        <>
          <label htmlFor="member-secret">{type === 'reset' ? 'New password' : 'Password'}</label>
          <div className="passwordInput">
            <input
              id="member-secret"
              name="password"
              type={visible ? 'text' : 'password'}
              required
              autoComplete={login ? 'current-password' : 'new-password'}
              minLength={login ? 1 : 10}
              maxLength={128}
              placeholder={login ? 'Your password' : 'At least 10 characters'}
            />
            <button
              type="button"
              aria-label={visible ? 'Hide password' : 'Show password'}
              onClick={() => show(!visible)}
            >
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </>
      )}
      {type === 'reset' && (
        <label>
          Confirm new password
          <input
            type={visible ? 'text' : 'password'}
            name="confirm"
            autoComplete="new-password"
            required
            minLength={10}
            maxLength={128}
          />
        </label>
      )}
      {login && (
        <button type="button" className="forgotLink" onClick={() => open('forgot')}>
          Forgot password?
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      {unconfirmed && (
        <button type="button" className="switch" disabled={busy} onClick={resend}>
          Resend confirmation
        </button>
      )}
      <button className="btn primary" disabled={busy}>
        {busy ? 'Please wait…' : submitLabel}
      </button>
      {profile ? (
        <button type="button" className="switch" onClick={() => open('reset')}>
          Change password
        </button>
      ) : (
        type !== 'reset' &&
        type !== 'expired' && (
          <button
            type="button"
            className="switch"
            onClick={() => open(login ? 'register' : 'login')}
          >
            {login
              ? 'New here? Create account'
              : register
                ? 'Already a member? Sign in'
                : 'Back to sign in'}
          </button>
        )
      )}
    </form>
  )
}

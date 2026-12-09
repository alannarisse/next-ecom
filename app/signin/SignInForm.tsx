'use client'
import Link from 'next/link'
import { signIn } from 'next-auth/react'
import { useState } from 'react'

const messages: Record<string, string> = {
  AccessDenied: 'Google sign-in was cancelled or access was not granted. You can try again or keep browsing.',
  OAuthSignin: 'Google sign-in could not be started. Please try again shortly.',
  OAuthCallback: 'Google sign-in could not be completed. Please try again.',
  OAuthCreateAccount: 'Your account could not be created. Please try again shortly.',
  OAuthAccountNotLinked: 'This email is already associated with another sign-in method. Use the original account or contact the shop owner.',
  Callback: 'Your sign-in session could not be completed. Please try again.',
  Configuration: 'Sign-in is temporarily unavailable. You can keep browsing and using your cart.',
  SessionRequired: 'Please sign in to view your orders.',
  SessionUnavailable: 'Your session could not be checked. Please sign in again.',
  Default: 'Sign-in could not be completed. Please try again.',
}

export default function SignInForm({ callbackUrl, error, configured }: {
  callbackUrl: string; error?: string; configured: boolean
}) {
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState('')
  const message = failure || (error ? messages[error] || messages.Default : '')
  async function continueWithGoogle() {
    setFailure(''); setPending(true)
    try {
      // NextAuth owns the CSRF token, state and PKCE exchange. No client-made session.
      await signIn('google', { callbackUrl })
    } catch {
      setFailure('Google sign-in could not be started. Check your connection and try again.')
      setPending(false)
    }
  }
  return <section className="max-w-lg mx-auto my-12 p-6 rounded-lg bg-base-200" aria-labelledby="signin-title">
    <h1 id="signin-title" className="font-bubblegum font-normal text-3xl mb-4">Sign in to Robot+Monkey</h1>
    <p className="mb-4">Use your Google account to view your orders. You can browse and keep items in your cart without signing in.</p>
    {message && <p role="alert" className="mb-4">{message}</p>}
    {!configured && <p role="alert" className="mb-4">Sign-in is not configured yet. Please try again later; your cart will be kept.</p>}
    <button type="button" onClick={continueWithGoogle} disabled={pending || !configured}
      className="btn btn-primary" aria-busy={pending}>
      {pending ? 'Connecting to Google…' : 'Continue with Google'}
    </button>
    {pending && <div className="mt-4" role="status"><p>Opening Google sign-in…</p>
      <button type="button" className="underline mt-2" onClick={() => setPending(false)}>Try again</button>
    </div>}
    <p className="mt-6"><Link className="underline" href={callbackUrl === '/dashboard' ? '/' : callbackUrl}>Continue browsing</Link></p>
  </section>
}

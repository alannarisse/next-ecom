'use client'
import { signOut, useSession } from 'next-auth/react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import Cart from './Cart'
import { useCartStore } from '@/store'
import { AiFillShopping } from 'react-icons/ai'
import { motion, AnimatePresence } from 'framer-motion'
import DarkLight from './DarkLight'

export default function Nav() {
  const { data: session, status } = useSession()
  const cart = useCartStore(state => state.cart)
  const isOpen = useCartStore(state => state.isOpen)
  const toggleCart = useCartStore(state => state.toggleCart)
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState('')
  const pathname = usePathname() || '/'
  const returnTo = pathname === '/signin' ? '/' : pathname
  const signInUrl = `/signin?callbackUrl=${encodeURIComponent(returnTo)}`
  const user = session?.user

  async function leave() {
    setSigningOut(true); setError('')
    try {
      const result = await signOut({ redirect: false, callbackUrl: '/' })
      if (!result?.url) throw new Error('Sign out failed')
      useCartStore.setState({ isOpen: false, onCheckout: 'cart', paymentIntent: '' })
      // A full navigation also discards cached protected server-component payloads.
      window.location.assign('/')
    } catch {
      setError('Sign out could not be completed. Please try again.')
      setSigningOut(false)
    }
  }
  return <nav aria-label="Shop navigation" className="flex flex-wrap gap-4 justify-between items-center py-8">
    <Link className="flex items-center gap-3 font-bubblegum text-3xl sm:text-4xl" href="/">
      <Image src="/robot-monkey-color.svg" alt="" width={64} height={64} priority className="h-14 w-14 sm:h-16 sm:w-16 shrink-0" />
      <span>Robot+Monkey</span>
    </Link>
    <ul className="flex flex-wrap items-center gap-4">
      <li><button type="button" aria-label="Open shopping cart" className="text-3xl relative" onClick={toggleCart}>
        <AiFillShopping aria-hidden="true" />
        <AnimatePresence>{cart.length > 0 && <motion.span animate={{ scale: 1 }} initial={{ scale: 0 }} exit={{ scale: 0 }}
          className="bg-primary text-sm font-bold w-5 h-5 rounded-full absolute left-4 bottom-4 flex items-center justify-center">{cart.length}</motion.span>}</AnimatePresence>
      </button></li>
      <li><DarkLight /></li>
      {status === 'loading' ? <li role="status">Checking sign-in…</li> : user ? <>
        <li><details className="relative">
          <summary className="cursor-pointer flex items-center gap-2" aria-label="Account menu">
            {user.image && <Image src={user.image} alt="" width={40} height={40} className="rounded-full" />}
            <span>{user.name || user.email || 'Your account'}</span>
          </summary>
          <ul className="absolute right-0 z-40 p-4 space-y-4 shadow-lg border-2 bg-base-100 min-w-max rounded-box">
            <li><Link href="/dashboard">Your orders</Link></li>
            <li><button type="button" disabled={signingOut} onClick={leave}>{signingOut ? 'Signing out…' : 'Sign out'}</button></li>
          </ul>
        </details></li>
      </> : <li><Link href={signInUrl} className="bg-primary rounded-md py-2 px-4">Sign in</Link></li>}
    </ul>
    {error && <p role="alert" className="w-full">{error}</p>}
    <AnimatePresence>{isOpen && <Cart />}</AnimatePresence>
  </nav>
}

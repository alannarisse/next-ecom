'use client'
import { loadStripe, StripeElementsOptions } from '@stripe/stripe-js'
import { Elements } from '@stripe/react-stripe-js'
import { useCartStore, useThemeStore } from '@/store'
import { useState, useEffect, useRef } from 'react'
import CheckOutForm from './CheckOutForm'

const publicKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
const stripePromise = publicKey ? loadStripe(publicKey) : null

export default function Checkout() {
  const cart = useCartStore(state => state.cart)
  const paymentIntent = useCartStore(state => state.paymentIntent)
  const setPaymentIntent = useCartStore(state => state.setPaymentIntent)
  const mode = useThemeStore(state => state.mode)
  const [clientSecret, setClientSecret] = useState('')
  const [amount, setAmount] = useState(0)
  const checkoutKey = useRef('')
  const [error, setError] = useState('')
  useEffect(() => {
    if (!stripePromise) return
    if (!checkoutKey.current) checkoutKey.current = crypto.randomUUID()
    let active = true
    async function prepare() {
      try {
        const response = await fetch('/api/create-payment-intent', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: cart.map(({ id, quantity }) => ({ id, quantity })), payment_intent_id: paymentIntent, checkout_key: checkoutKey.current }),
        })
        const data = await response.json()
        if (!response.ok) {
          if (active && [400, 409].includes(response.status)) setPaymentIntent('')
          throw new Error(data.message || 'Checkout could not be started.')
        }
        if (!data.paymentIntent?.client_secret) throw new Error('Checkout did not return payment details.')
        if (active) { setAmount(data.paymentIntent.amount); setClientSecret(data.paymentIntent.client_secret); setPaymentIntent(data.paymentIntent.id) }
      } catch (error) {
        if (active) setError(error instanceof Error ? error.message : 'Checkout could not be started.')
      }
    }
    prepare()
    return () => { active = false }
    // The cart is fixed for this checkout attempt; return to cart before editing it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  if (!stripePromise) return <p role="alert">Checkout is not configured yet. You can still browse products and keep items in your cart.</p>
  if (error) return <div role="alert"><p>{error}</p><a href="/signin">Sign in</a><p>Return to your cart to try again.</p></div>
  const options: StripeElementsOptions = { clientSecret, appearance: { theme: mode === 'dark' ? 'night' : 'stripe', labels: 'floating' } }
  return clientSecret ? <Elements options={options} stripe={stripePromise}><CheckOutForm clientSecret={clientSecret} amount={amount} /></Elements> : <p role="status">Preparing checkout…</p>
}

'use client'

import {useState, useEffect} from 'react'
import {PaymentElement, useStripe, useElements} from '@stripe/react-stripe-js'
import { useCartStore } from '@/store'
import formatPrice from '@/util/PriceFormat'


export default function CheckOutForm({
  clientSecret,
  amount,
}: {
  clientSecret: string
  amount: number
}){
  const stripe = useStripe()
  const elements = useElements()
  const [isLoading, setIsLoading] = useState(false)
  const [message, setMessage] = useState('')


  const cartStore = useCartStore()

  const formattedPrice = formatPrice(amount)

  useEffect(() => {
    if(!stripe){
      return
    }
    if(!clientSecret){
      return
    }
  }, [stripe])

  const handleSubmit = async (e:React.FormEvent) => {
    e.preventDefault()
    if(!stripe || !elements) {
      return
    }
    setIsLoading(true)

    setMessage('')
    try {
      const result = await stripe.confirmPayment({
        elements, confirmParams: { return_url: `${window.location.origin}/dashboard` }, redirect: 'if_required',
      })
      if (result.error) setMessage(result.error.message || 'Payment failed. Please try again.')
      else if (result.paymentIntent?.status === 'succeeded') cartStore.setOnCheckout('success')
      else setMessage('Your payment is still processing. Check your order history shortly.')
    } catch {
      setMessage('Payment could not be confirmed. Check your order before retrying.')
    } finally { setIsLoading(false) }
  }
  
  return(
    <form onSubmit={handleSubmit} id='payment-form'>
      <p role="alert">{message}</p>
      <PaymentElement id="payment-element" options={{layout:'tabs'}} />
      <h1 className="mt-4 font-bold">Total: {formattedPrice}</h1>
      <button 
      className="btn-primary btn mt-4 py-2 px-4"
      id="submit" disabled={isLoading || !stripe || !elements}>
        <span id="button-text">
          {isLoading ? <span>Processing...</span> : <span>Pay Now</span>}
        </span>
      </button>
    </form>
  )
}
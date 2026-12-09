import Stripe from 'stripe'
import { getStripe } from '@/util/stripe'
import prisma from '@/util/prisma'
import { buffer } from 'micro'
import { NextApiRequest, NextApiResponse } from 'next'

export const config = { api: { bodyParser: false } }

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ message: 'Method not allowed' }) }
  if (!process.env.STRIPE_WEBHOOK_SECRET) return res.status(503).json({ message: 'Webhook is not configured' })
  const signature = req.headers['stripe-signature']
  if (typeof signature !== 'string') return res.status(400).json({ message: 'Missing Stripe signature' })
  let event: Stripe.Event
  try {
    event = getStripe().webhooks.constructEvent(await buffer(req), signature, process.env.STRIPE_WEBHOOK_SECRET)
  } catch { return res.status(400).json({ message: 'Invalid webhook signature' }) }
  try {
    if (event.type === 'payment_intent.succeeded') {
      const payment = event.data.object as Stripe.PaymentIntent
      if (payment.status === 'succeeded') await prisma.order.updateMany({
        where: { paymentIntentID: payment.id, amount: payment.amount, currency: payment.currency },
        data: { status: 'complete' },
      })
    } else if (event.type === 'charge.succeeded') {
      // Preserve compatibility with the prototype's original webhook subscription.
      const charge = event.data.object as Stripe.Charge
      if (charge.paid && charge.status === 'succeeded' && typeof charge.payment_intent === 'string') {
        await prisma.order.updateMany({
          where: { paymentIntentID: charge.payment_intent, amount: charge.amount, currency: charge.currency },
          data: { status: 'complete' },
        })
      }
    }
    return res.json({ received: true })
  } catch { return res.status(500).json({ message: 'Order update failed; delivery can be retried.' }) }
}

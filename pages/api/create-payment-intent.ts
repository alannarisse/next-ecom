import { NextApiRequest, NextApiResponse } from 'next'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/util/auth'
import prisma from '@/util/prisma'
import { getStripe } from '@/util/stripe'
import { getProduct } from '@/util/catalog'

type RequestedItem = { id: string; quantity: number }

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ message: 'Method not allowed' }) }
  try {
    const session = await getServerSession(req, res, authOptions)
    if (!session?.user?.id) return res.status(403).json({ message: 'Please sign in before checking out.' })
    const { items, payment_intent_id, checkout_key } = req.body || {}
    if (!Array.isArray(items) || !items.length || items.length > 100 || items.some(item =>
      !item || typeof item.id !== 'string' || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99
    ) || new Set(items.map(item => item.id)).size !== items.length ||
      (payment_intent_id && typeof payment_intent_id !== 'string') ||
      typeof checkout_key !== 'string' || !/^[a-zA-Z0-9-]{16,64}$/.test(checkout_key)) {
      return res.status(400).json({ message: 'The cart is invalid. Please review its items and quantities.' })
    }
    // Prices, names and images always come from Stripe, never from the browser.
    const products = await Promise.all((items as RequestedItem[]).map(async item => {
      const product = await getProduct(item.id)
      if (!product || product.unit_amount === null || product.unit_amount <= 0) throw new Error('UNAVAILABLE_PRODUCT')
      return { name: product.name, description: product.description, image: product.image,
        unit_amount: product.unit_amount, quantity: item.quantity }
    }))
    const amount = products.reduce((total, product) => total + product.unit_amount * product.quantity, 0)
    if (!Number.isSafeInteger(amount) || amount < 50 || amount > 99999999) return res.status(400).json({ message: 'The order total is outside the supported range.' })
    const stripe = getStripe()
    if (payment_intent_id) {
      // Check ownership before retrieving or changing another person's payment intent.
      const existing = await prisma.order.findFirst({ where: { paymentIntentID: payment_intent_id, userId: session.user.id }, include: { products: true } })
      if (!existing || existing.status !== 'pending') return res.status(400).json({ message: 'This checkout is no longer available. Return to your cart and try again.' })
      const intent = await stripe.paymentIntents.retrieve(payment_intent_id)
      if (!['requires_payment_method', 'requires_confirmation'].includes(intent.status)) return res.status(409).json({ message: 'This payment can no longer be changed.' })
      const paymentIntent = await stripe.paymentIntents.update(payment_intent_id, { amount })
      await prisma.order.update({ where: { id: existing.id }, data: { amount, products: { deleteMany: {}, create: products } } })
      return res.status(200).json({ paymentIntent })
    }
    const paymentIntent = await stripe.paymentIntents.create({ amount, currency: 'usd', automatic_payment_methods: { enabled: true }, metadata: { userId: session.user.id } }, { idempotencyKey: `checkout:${session.user.id}:${checkout_key}` })
    try {
      await prisma.order.upsert({ where: { paymentIntentID: paymentIntent.id }, update: {}, create: { user: { connect: { id: session.user.id } }, amount, currency: 'usd', status: 'pending', paymentIntentID: paymentIntent.id, products: { create: products } } })
    } catch (error) {
      await stripe.paymentIntents.cancel(paymentIntent.id).catch(() => undefined)
      throw error
    }
    return res.status(200).json({ paymentIntent })
  } catch (error) {
    if (error instanceof Error && error.message === 'UNAVAILABLE_PRODUCT') return res.status(400).json({ message: 'An item is no longer available. Please review your cart.' })
    return res.status(503).json({ message: 'Checkout is temporarily unavailable. Your cart has been kept.' })
  }
}

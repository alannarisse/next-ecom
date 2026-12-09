import Stripe from 'stripe'
import { getStripe } from './stripe'
import { ProductType } from '@/types/ProductType'

function toProduct(product: Stripe.Product, price: Stripe.Price | null): ProductType {
  return {
    id: product.id, name: product.name,
    image: product.images[0] || '/basket-icon.png',
    unit_amount: price?.unit_amount ?? null,
    description: product.description,
    metadata: { features: product.metadata.features || '', artist: product.metadata.artist || '' },
  }
}

export async function getProduct(id: string): Promise<ProductType | null> {
  const stripe = getStripe()
  let product: Stripe.Product | Stripe.DeletedProduct
  try { product = await stripe.products.retrieve(id) }
  catch (error) {
    if (error instanceof Stripe.errors.StripeInvalidRequestError && error.statusCode === 404) return null
    throw error
  }
  if (product.deleted || !product.active) return null
  return withPrice(stripe, product)
}

async function withPrice(stripe: Stripe, product: Stripe.Product): Promise<ProductType> {
  const prices = await stripe.prices.list({ product: product.id, active: true, type: 'one_time', limit: 100 })
  const defaultPrice = typeof product.default_price === 'string' ? product.default_price : product.default_price?.id
  const price = prices.data.find(p => p.id === defaultPrice && p.currency === 'usd' && p.unit_amount !== null)
    || prices.data.find(p => p.currency === 'usd' && p.unit_amount !== null) || null
  return toProduct(product, price)
}

export async function getProducts(): Promise<ProductType[]> {
  const stripe = getStripe()
  const products: Stripe.Product[] = []
  for await (const product of stripe.products.list({ active: true, limit: 100 })) products.push(product)
  return Promise.all(products.map(product => withPrice(stripe, product)))
}

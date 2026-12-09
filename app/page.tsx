import Product from './components/Product'
import { getProducts } from '@/util/catalog'

export const dynamic = 'force-dynamic'

export default async function Home() {
  let products
  try { products = await getProducts() }
  catch {
    return <main className="py-8"><h2>Products are temporarily unavailable</h2><p>The catalog could not be loaded. Please try again shortly.</p></main>
  }
  return <main className="grid grid-cols-fluid">
    {products.length ? products.map(product => <Product {...product} key={product.id} />) : <p>No products are available yet.</p>}
  </main>
}

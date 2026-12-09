import prisma from '@/util/prisma'
import { getShopSession } from '@/util/session'
import { redirect } from 'next/navigation'
import formatPrice from '@/util/PriceFormat'
import Image from 'next/image'
import OrdersGuard from './OrdersGuard'

export const dynamic = 'force-dynamic'

export default async function Dashboard() {
  const session = await getShopSession()
  if (!session?.user?.id) redirect('/signin?callbackUrl=%2Fdashboard&error=SessionRequired')
  let orders
  try {
    orders = await prisma.order.findMany({
      where: { userId: session.user.id, status: 'complete' },
      include: { products: true }, orderBy: { createdDate: 'desc' },
    })
  } catch {
    console.error('[orders] LOAD_FAILED')
    return <main className="py-8"><h1 className="text-2xl mb-4">Your order history</h1>
      <p role="alert">Your orders could not be loaded. Please try again shortly.</p>
      <a href="/dashboard" className="underline">Try again</a></main>
  }
  return <OrdersGuard><main className="py-8">
    <h1 className="text-2xl mb-4">Your order history</h1>
    {!orders.length && <p>No orders placed yet.</p>}
    {orders.map(order => <article key={order.id} className="mb-6">
      <h2>Order: {order.id}</h2>
      <p>Placed: {new Date(order.createdDate).toLocaleDateString('en-US')}</p>
      <p>Status: {order.status}</p><p>Total: {formatPrice(order.amount)}</p>
      <div className="flex flex-wrap gap-8">{order.products.map(product => <div key={product.id} className="py-2 bg-base-200">
        <h3>{product.name}</h3>
        {product.image && <Image src={product.image} unoptimized={product.image.startsWith('https://files.stripe.com/')} width={80} height={80} alt={product.name} />}
        <p>Price: {formatPrice(product.unit_amount)}</p><p>Quantity: {product.quantity}</p>
      </div>)}</div>
    </article>)}
  </main></OrdersGuard>
}

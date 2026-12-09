import Image from 'next/image'
import { notFound } from 'next/navigation'
import formatPrice from '@/util/PriceFormat'
import { getProduct } from '@/util/catalog'
import AddCart from './AddCart'

export const dynamic = 'force-dynamic'

export default async function Product({ params }: { params: { id: string } }) {
  const product = await getProduct(params.id)
  if (!product) notFound()
  return <article className="grid grid-cols-1 gap-2 lg:grid-cols-2 items-center">
    <Image src={product.image} unoptimized={product.image.startsWith('https://files.stripe.com/')} alt={product.name} width={650} height={650} priority className="w-full" />
    <div>
      <h1>{product.name}</h1>
      <h2>{product.unit_amount !== null ? formatPrice(product.unit_amount) : 'Contact us for price'}</h2>
      <p>{product.metadata.artist}</p><p>{product.description}</p><p>{product.metadata.features}</p>
      {product.unit_amount !== null && <AddCart {...product} unit_amount={product.unit_amount} />}
    </div>
  </article>
}

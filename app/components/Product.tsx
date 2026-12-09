import Image from 'next/image'
import formatPrice from '@/util/PriceFormat'
import { ProductType } from '@/types/ProductType'
import Link from 'next/link'

export default function Product({ name, image, unit_amount, id, metadata }: ProductType) {
  return <Link href={`/product/${id}`} className="shadow-lg m-4 p-2">
    <Image src={image} unoptimized={image.startsWith('https://files.stripe.com/')} alt={name} width={350} height={350} />
    <h2>{name}</h2><p>{metadata.artist}</p>
    <p className="text-primary">{unit_amount !== null ? formatPrice(unit_amount) : 'Contact us for price'}</p>
  </Link>
}

'use client'

import Image from "next/image"
import { useCartStore } from "@/store"
import formatPrice from "@/util/PriceFormat"
import {IoAddCircle, IoRemoveCircle, IoCloseSharp} from 'react-icons/io5'
import basket from '@/public/basket-icon.png'
import { motion, AnimatePresence } from 'framer-motion'
import Checkout from "./Checkout"
import OrderConfirmed from "./OrderConfirmed"

export default function Cart() {
  const cartStore = useCartStore()

  // total price
  const totalPrice = cartStore.cart.reduce((acc, item) => {
    return acc + item.unit_amount * item.quantity
  }, 0)
  // console.log(cartStore.isOpen)
  // console.log(cartStore.cart.length)
  return (
    <motion.div layout
    initial={{opacity:0}}
    animate={{opacity:1}}
    exit={{opacity:0}}
    onClick={() => cartStore.toggleCart()} className="fixed z-50 left-0 top-0 w-full h-screen bg-base-300">
      <motion.div layout onClick={(e) => e.stopPropagation()}className="bg-base-100 absolute right-0 top-0 w-full lg:w-1/3 h-screen p-12 overflow-y-scroll">
        {cartStore.onCheckout === 'cart' && (
        <button type="button" aria-label="Close shopping cart" onClick={() => cartStore.toggleCart()} className="absolute top-2 right-1"><IoCloseSharp /></button>
        )}

      {cartStore.onCheckout === 'checkout' && (
        <button type="button" onClick={() => cartStore.setOnCheckout('cart')} className="absolute top-2 right-1">Return to cart</button>
        )}
        
        {cartStore.onCheckout === 'cart' && (<h1>here's your shopping list</h1>)}
        <AnimatePresence>
        {!cartStore.cart.length && cartStore.onCheckout === 'cart' && (
                <motion.div
                animate={{scale:1, rotateZ:0,opacity:0.75}}
                initial={{scale:0, rotateZ:-10, opacity:0}}
                exit={{scale:0, rotateZ:-10, opacity:0}}
                >
                  <h1>Cart is empty</h1>
                  <Image src={basket} width={200} height="200" alt="empty basket" />
                </motion.div>
              )}
        </AnimatePresence>
        
        {/* Cart Items */}
        {cartStore.onCheckout === 'cart' && (
        <>
        {cartStore.cart.map((item) => (
          
          <motion.div layout key={item.id} className="flex py-4 gap-4">
            <Image className="rounded-md h-24" src={item.image} unoptimized={item.image.startsWith('https://files.stripe.com/')} alt={item.name} width={120} height={120}/>
            <div>
              <h2>{item.name}</h2>
              {/* view and change quanitity */}
              <div className="flex gap-2">
              <h2>{item.quantity}</h2>
              
              <button aria-label={`Remove one ${item.name}`} onClick={() => cartStore.removeProduct(
                {
                id: item.id,
                image: item.image,
                name: item.name,
                unit_amount: item.unit_amount,
                quantity: item.quantity
                })
              }><IoRemoveCircle/></button>
              <button aria-label={`Add one ${item.name}`} onClick={() => cartStore.addProduct(
                {
                id: item.id,
                image: item.image,
                name: item.name,
                unit_amount: item.unit_amount,
                quantity: item.quantity
                })
              }
                ><IoAddCircle/></button>
              </div>

              <p>{item.unit_amount && formatPrice(item.unit_amount)}</p>
            
              
             </div>

            
              
          </motion.div>
          
        ))}
        </>
        )}
          {cartStore.onCheckout === 'cart' && (
              <>
              <p>Total: {formatPrice(totalPrice)}</p>

              <button disabled={!cartStore.cart.length}
              onClick={() => cartStore.setOnCheckout("checkout")}
              className="bg-primary mt-4 rounded-md py-2 px-4">
                Check Out
              </button>
              </>
              )} 
              {/* checkout form */}
              {cartStore.onCheckout === 'checkout' && <Checkout />}
              {cartStore.onCheckout === 'success' && <OrderConfirmed />}
            
      </motion.div>
    </motion.div>
  )
}
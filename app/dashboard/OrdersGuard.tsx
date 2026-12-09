'use client'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { ReactNode, useEffect } from 'react'

export default function OrdersGuard({ children }: { children: ReactNode }) {
  const { status } = useSession()
  const router = useRouter()
  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/signin?callbackUrl=%2Fdashboard&error=SessionRequired')
  }, [status, router])
  // Server-side authorization is mandatory; this also hides cached content on expiry/sign-out.
  return status === 'authenticated' ? <>{children}</> : <p role="status">Checking your session…</p>
}

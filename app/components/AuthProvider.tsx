'use client'
import { Session } from 'next-auth'
import { SessionProvider } from 'next-auth/react'
import { ReactNode } from 'react'

export default function AuthProvider({ session, children }: { session: Session | null; children: ReactNode }) {
  return <SessionProvider session={session} refetchOnWindowFocus refetchInterval={300} refetchWhenOffline={false}>
    {children}
  </SessionProvider>
}

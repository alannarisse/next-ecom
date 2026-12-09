'use client'
import { useThemeStore } from '@/store'
import { ReactNode, useEffect, useState } from 'react'

export default function Hydrate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const mode = useThemeStore(state => state.mode)
  useEffect(() => { setReady(true) }, [])
  useEffect(() => { document.documentElement.dataset.theme = mode }, [mode])
  return ready ? <>{children}</> : <p role="status">Loading the shop…</p>
}

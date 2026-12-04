'use client'

import { useEffect, useRef } from 'react'
import { setFallbackDefault } from '@/lib/demo-state'

export function DemoBoot({ fallbackDefault }: { fallbackDefault: boolean }) {
  const once = useRef(false)
  useEffect(() => {
    if (once.current) return
    once.current = true
    setFallbackDefault(fallbackDefault)
  }, [fallbackDefault])
  return null
}

'use client'

import { createContext, useContext } from 'react'
import { AuthUser } from '@/lib/api'

interface AdvisorPortalContextValue {
  user: AuthUser
  unreadCount: number
  setUnreadCount: (count: number) => void
}

export const AdvisorPortalContext = createContext<AdvisorPortalContextValue | null>(null)

export function useAdvisorPortal() {
  const ctx = useContext(AdvisorPortalContext)
  if (!ctx) {
    throw new Error('useAdvisorPortal must be used within AdvisorLayout')
  }
  return ctx
}

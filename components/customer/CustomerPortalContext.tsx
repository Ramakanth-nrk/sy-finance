'use client'

import { createContext, useContext } from 'react'
import { AuthUser } from '@/lib/api'

interface CustomerPortalContextValue {
  user: AuthUser
  setUser: (user: AuthUser) => void
  unreadCount: number
  setUnreadCount: (count: number) => void
  refreshPortal: () => Promise<void>
}

export const CustomerPortalContext = createContext<CustomerPortalContextValue | null>(null)

export function useCustomerPortal() {
  const ctx = useContext(CustomerPortalContext)
  if (!ctx) {
    throw new Error('useCustomerPortal must be used within CustomerDashboardLayout')
  }
  return ctx
}

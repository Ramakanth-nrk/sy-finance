'use client'

import { createContext, useContext } from 'react'
import { AuthUser } from '@/lib/api'

interface AdminPortalContextValue {
  user: AuthUser
  unreadCount: number
  setUnreadCount: (count: number) => void
}

export const AdminPortalContext = createContext<AdminPortalContextValue | null>(null)

export function useAdminPortal() {
  const ctx = useContext(AdminPortalContext)
  if (!ctx) {
    throw new Error('useAdminPortal must be used within AdminLayout')
  }
  return ctx
}

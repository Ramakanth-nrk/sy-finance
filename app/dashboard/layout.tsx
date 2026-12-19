'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import {
  AuthUser,
  getCustomerNotifications,
  getMe,
  logoutUser,
  refreshSession,
} from '@/lib/api'
import CustomerHeader from '@/components/customer/CustomerHeader'
import CustomerMobileNav from '@/components/customer/CustomerMobileNav'
import CustomerSidebar from '@/components/customer/CustomerSidebar'
import { CustomerPortalContext } from '@/components/customer/CustomerPortalContext'

export default function CustomerDashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const [user, setUser] = useState<AuthUser | null>(null)
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)

  const loadSession = useCallback(async () => {
    try {
      let meRes: { success: boolean; user: AuthUser }
      try {
        meRes = await getMe()
      } catch {
        // Attempt silent refresh once before redirecting to login
        await refreshSession()
        meRes = await getMe()
      }

      if (meRes.user.role !== 'CUSTOMER') {
        router.replace('/')
        return
      }

      setUser(meRes.user)

      const notifRes = await getCustomerNotifications().catch(() => null)
      if (notifRes) {
        setUnreadCount(notifRes.unreadCount)
      }
    } catch {
      router.replace('/login?reason=session_expired')
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    void loadSession()
  }, [loadSession])

  async function handleLogout() {
    try {
      await logoutUser()
    } finally {
      router.replace('/login')
      router.refresh()
    }
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen portal-fintech-bg portal-font-inter flex items-center justify-center">
        <div className="fintech-card px-6 py-4 flex items-center gap-3 text-sm font-medium text-[#172F55]">
          <Loader2 className="h-5 w-5 animate-spin text-[#00A878]" />
          <span>Loading your portal...</span>
        </div>
      </div>
    )
  }

  return (
    <CustomerPortalContext.Provider
      value={{
        user,
        setUser,
        unreadCount,
        setUnreadCount,
        refreshPortal: loadSession,
      }}
    >
      <div className="min-h-screen md:h-screen md:overflow-hidden portal-fintech-bg portal-font-inter flex overflow-x-hidden">
        <CustomerSidebar
          user={user}
          onLogout={() => void handleLogout()}
          unreadCount={unreadCount}
        />
        <div className="flex-1 flex flex-col min-w-0 md:h-screen md:overflow-y-auto">
          <CustomerHeader
            user={user}
            unreadCount={unreadCount}
            onLogout={() => void handleLogout()}
          />
          <main className="flex-1 px-4 sm:px-6 lg:px-8 pt-[74px] md:pt-5 pb-24 md:pb-10 max-w-[1180px] w-full mx-auto">
            {children}
          </main>
        </div>
        <CustomerMobileNav unreadCount={unreadCount} />
      </div>
    </CustomerPortalContext.Provider>
  )
}

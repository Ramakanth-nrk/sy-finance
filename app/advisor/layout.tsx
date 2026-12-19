'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { AuthUser, getMe, logoutUser, refreshSession } from '@/lib/api'
import AdvisorHeader from '@/components/advisor/AdvisorHeader'
import { AdvisorPortalContext } from '@/components/advisor/AdvisorPortalContext'
import AdvisorSidebar from '@/components/advisor/AdvisorSidebar'

export default function AdvisorLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [user, setUser] = useState<AuthUser | null>(null)
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const loadSession = useCallback(async () => {
    try {
      let meRes: { success: boolean; user: AuthUser }
      try {
        meRes = await getMe()
      } catch {
        await refreshSession()
        meRes = await getMe()
      }

      if (meRes.user.role !== 'ADVISOR') {
        router.replace(meRes.user.role === 'SUPER_ADMIN' ? '/admin' : '/dashboard')
        return
      }

      setUser(meRes.user)
    } catch {
      router.replace('/staff/login')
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
      router.replace('/staff/login')
      router.refresh()
    }
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen portal-fintech-bg flex items-center justify-center p-4">
        <div className="fintech-card px-7 py-5 flex items-center gap-3.5 text-base font-semibold text-[#14243A]">
          <Loader2 className="h-5 w-5 animate-spin text-[#00A878]" />
          <span>Loading advisor workspace...</span>
        </div>
      </div>
    )
  }

  return (
    <AdvisorPortalContext.Provider value={{ user, unreadCount, setUnreadCount }}>
      <div className="min-h-screen lg:h-screen lg:overflow-hidden portal-fintech-bg flex">
        <AdvisorSidebar
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onLogout={() => void handleLogout()}
          unreadCount={unreadCount}
        />
        <div className="flex-1 flex flex-col min-w-0 lg:h-screen lg:overflow-y-auto">
          <AdvisorHeader
            user={user}
            unreadCount={unreadCount}
            onOpenSidebar={() => setSidebarOpen(true)}
          />
          <main className="flex-1 px-4 pt-5 pb-8 sm:px-8 sm:pt-6 sm:pb-10 max-w-[1360px] w-full mx-auto">
            {children}
          </main>
        </div>
      </div>
    </AdvisorPortalContext.Provider>
  )
}

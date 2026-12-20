'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ApiClientError, AuthUser, getMe, logoutUser, refreshSession } from '@/lib/api'
import BrandLoader from '@/components/ui/BrandLoader'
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
        console.info(`[ADVISOR LAYOUT] /auth/me status=200, role=${meRes.user.role}`)
      } catch (meErr) {
        const status = meErr instanceof ApiClientError ? meErr.status : 'network'
        console.warn(`[ADVISOR LAYOUT] /auth/me failed (status=${status}), attempting refresh`)
        await refreshSession()
        meRes = await getMe()
        console.info(`[ADVISOR LAYOUT] /auth/me after refresh status=200, role=${meRes.user.role}`)
      }

      if (meRes.user.role !== 'ADVISOR') {
        const target = meRes.user.role === 'SUPER_ADMIN' ? '/admin' : '/dashboard'
        console.info(`[ADVISOR LAYOUT] Redirecting role=${meRes.user.role} to ${target}`)
        router.replace(target)
        return
      }

      setUser(meRes.user)
    } catch (err) {
      const status = err instanceof ApiClientError ? err.status : 'network'
      console.warn(`[ADVISOR LAYOUT] Session verification failed (status=${status}), redirecting to /staff/login`)
      router.replace('/staff/login?next=/advisor')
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
    return <BrandLoader variant="fullscreen" message="Preparing advisor workspace..." />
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

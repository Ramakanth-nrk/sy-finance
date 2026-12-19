'use client'

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import {
  CustomerNotificationItem,
  getSharedNotifications,
  markAllSharedNotificationsRead,
  markSharedNotificationRead,
} from '@/lib/api'
import { useAdvisorPortal } from '@/components/advisor/AdvisorPortalContext'
import NotificationList from '@/components/customer/NotificationList'

export default function AdvisorNotificationsPage() {
  const { setUnreadCount } = useAdvisorPortal()
  const [notifications, setNotifications] = useState<CustomerNotificationItem[]>([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void getSharedNotifications()
      .then((res) => {
        setNotifications(res.notifications)
        setUnread(res.unreadCount)
        setUnreadCount(res.unreadCount)
      })
      .finally(() => setLoading(false))
  }, [setUnreadCount])

  return (
    <div className="space-y-6">
      <div className="fintech-card p-6 sm:p-7">
        <span className="text-xs font-bold tracking-[0.14em] uppercase text-[#00916E]">
          NOTIFICATIONS
        </span>
        <h1 className="mt-1.5 text-2xl sm:text-[32px] font-extrabold tracking-tight text-[#14243A]">
          Advisor Notifications
        </h1>
      </div>

      {loading ? (
        <div className="fintech-card p-12 flex items-center justify-center gap-3 text-sm font-medium text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-[#00A878]" />
          Loading notifications...
        </div>
      ) : (
        <NotificationList
          notifications={notifications}
          unreadCount={unread}
          busy={busy}
          onMarkRead={async (id) => {
            setBusy(true)
            try {
              await markSharedNotificationRead(id)
              setNotifications((prev) =>
                prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
              )
              setUnread((prev) => {
                const next = Math.max(0, prev - 1)
                setUnreadCount(next)
                return next
              })
            } finally {
              setBusy(false)
            }
          }}
          onMarkAllRead={async () => {
            setBusy(true)
            try {
              await markAllSharedNotificationsRead()
              setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
              setUnread(0)
              setUnreadCount(0)
            } finally {
              setBusy(false)
            }
          }}
        />
      )}
    </div>
  )
}

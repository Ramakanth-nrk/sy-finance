'use client'

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import {
  CustomerNotificationItem,
  getCustomerNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/lib/api'
import { useCustomerPortal } from '@/components/customer/CustomerPortalContext'
import NotificationList from '@/components/customer/NotificationList'

export default function CustomerNotificationsPage() {
  const { setUnreadCount } = useCustomerPortal()
  const [notifications, setNotifications] = useState<CustomerNotificationItem[]>([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const res = await getCustomerNotifications()
        if (!active) return
        setNotifications(res.notifications)
        setUnread(res.unreadCount)
        setUnreadCount(res.unreadCount)
      } catch {
        if (active) setError('Unable to load notifications right now.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [setUnreadCount])

  async function handleMarkRead(id: string) {
    setBusy(true)
    try {
      await markNotificationRead(id)
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true, readAt: new Date().toISOString() } : n)),
      )
      setUnread((prev) => {
        const next = Math.max(0, prev - 1)
        setUnreadCount(next)
        return next
      })
    } finally {
      setBusy(false)
    }
  }

  async function handleMarkAllRead() {
    setBusy(true)
    try {
      await markAllNotificationsRead()
      const now = new Date().toISOString()
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true, readAt: n.readAt ?? now })))
      setUnread(0)
      setUnreadCount(0)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="fintech-card p-6">
        <span className="inline-block text-[11px] font-bold uppercase tracking-[0.1em] text-[#00A878]">
          NOTIFICATIONS
        </span>
        <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#172F55] m-0">
          Updates &amp; Reminders
        </h1>
        <p className="mt-1.5 text-xs sm:text-sm text-[#64748B] m-0">
          Stay informed about application status changes and follow-ups from our team.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-800"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="fintech-card p-10 flex items-center justify-center gap-2 text-xs text-[#64748B]">
          <Loader2 className="h-4 w-4 animate-spin text-[#00A878]" />
          Loading notifications...
        </div>
      ) : (
        <NotificationList
          notifications={notifications}
          unreadCount={unread}
          onMarkRead={handleMarkRead}
          onMarkAllRead={handleMarkAllRead}
          busy={busy}
        />
      )}
    </div>
  )
}

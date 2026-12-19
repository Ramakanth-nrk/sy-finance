'use client'

import { Bell, CheckCheck } from 'lucide-react'
import { CustomerNotificationItem } from '@/lib/api'
import { formatDateTime } from './statusUtils'

interface NotificationListProps {
  notifications: CustomerNotificationItem[]
  unreadCount: number
  onMarkRead: (id: string) => Promise<void>
  onMarkAllRead: () => Promise<void>
  busy?: boolean
}

export default function NotificationList({
  notifications,
  unreadCount,
  onMarkRead,
  onMarkAllRead,
  busy = false,
}: NotificationListProps) {
  return (
    <div className="space-y-4">
      <div className="fintech-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs sm:text-[13px] text-[#172F55]">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#00A878]/12 text-[#00A878]">
            <Bell size={15} />
          </span>
          <span>
            <strong className="font-bold">{unreadCount}</strong> unread notification
            {unreadCount === 1 ? '' : 's'}
          </span>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void onMarkAllRead()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F4F7FC] border border-[#E2E8F0] text-xs font-semibold text-[#292D91] hover:border-[#00A878] hover:text-[#00A878] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <CheckCheck size={14} />
            Mark all as read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="fintech-card p-10 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#F4F7FC] text-[#292D91]">
            <Bell className="h-6 w-6" />
          </span>
          <h3 className="mt-3.5 text-base font-extrabold text-[#172F55] m-0">
            No notifications yet
          </h3>
          <p className="mt-1.5 text-xs sm:text-sm text-[#64748B] m-0">
            Updates about your enquiries and follow-ups will appear here.
          </p>
        </div>
      ) : (
        <div className="fintech-card overflow-hidden divide-y divide-[#E2E8F0]">
          {notifications.map((item) => (
            <div
              key={item.id}
              className={`p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 transition-colors ${
                item.isRead ? 'bg-white' : 'bg-[#00A878]/[0.04]'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  {!item.isRead && (
                    <span className="h-2.5 w-2.5 rounded-full bg-[#00A878] shrink-0" aria-label="Unread" />
                  )}
                  <h3 className="text-sm font-extrabold text-[#172F55] m-0">{item.title}</h3>
                </div>
                <p className="text-xs sm:text-[13px] text-[#475569] leading-relaxed m-0">
                  {item.message}
                </p>
                <p className="text-[11px] font-mono text-[#64748B] m-0">
                  {formatDateTime(item.createdAt)}
                </p>
              </div>

              {!item.isRead && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onMarkRead(item.id)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#00A878] hover:border-[#00A878] transition-colors shrink-0 self-start cursor-pointer"
                >
                  Mark as read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

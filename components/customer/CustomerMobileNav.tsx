'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Bell, FileText, Home, ShieldCheck, UserRound } from 'lucide-react'

const mobileNavItems = [
  { href: '/dashboard', label: 'Home', icon: Home, exact: true },
  { href: '/dashboard/applications', label: 'Applications', icon: FileText, exact: false },
  { href: '/dashboard/credit-health', label: 'Credit', icon: ShieldCheck, exact: false },
  { href: '/dashboard/notifications', label: 'Alerts', icon: Bell, exact: false },
  { href: '/dashboard/profile', label: 'Profile', icon: UserRound, exact: false },
]

export default function CustomerMobileNav({ unreadCount = 0 }: { unreadCount?: number }) {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Mobile customer navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md rounded-t-[20px] border-t border-[#E2E8F0] shadow-[0_-8px_28px_rgba(23,47,85,0.08)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-[66px] px-1.5 items-center">
        {mobileNavItems.map((item) => {
          const Icon = item.icon
          const active = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href)
          const isAlerts = item.href === '/dashboard/notifications'

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl transition-all ${
                active
                  ? 'text-[#00A878] font-semibold'
                  : 'text-[#64748B] hover:text-[#172F55] font-medium'
              }`}
            >
              <span
                className={`relative grid place-items-center w-9 h-7 rounded-full transition-colors ${
                  active ? 'bg-[#00A878]/12' : 'bg-transparent'
                }`}
              >
                <Icon size={18} strokeWidth={active ? 2.2 : 1.85} />
                {isAlerts && unreadCount > 0 && (
                  <span className="absolute -top-0.5 right-0.5 grid h-4 min-w-4 px-1 place-items-center rounded-full bg-[#00A878] text-[9px] font-bold text-white shadow-xs">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </span>
              <span className="text-[10.5px] leading-none tracking-tight">{item.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

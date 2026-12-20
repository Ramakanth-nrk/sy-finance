'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Bell,
  FileText,
  Headset,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { AuthUser } from '@/lib/api'

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { href: '/dashboard/applications', label: 'My Applications', icon: FileText, exact: false },
  { href: '/dashboard/credit-health', label: 'Credit Health', icon: ShieldCheck, exact: false },
  { href: '/dashboard/notifications', label: 'Notifications', icon: Bell, exact: false },
  { href: '/dashboard/profile', label: 'My Profile', icon: UserRound, exact: false },
  { href: '/dashboard/support', label: 'Support', icon: Headset, exact: false },
]

interface CustomerSidebarProps {
  user: AuthUser
  onLogout: () => void
  unreadCount?: number
}

export default function CustomerSidebar({
  onLogout,
  unreadCount = 0,
}: CustomerSidebarProps) {
  const pathname = usePathname()

  return (
    <aside
      aria-label="Customer sidebar"
      className="hidden md:flex md:flex-col md:w-[236px] lg:w-[268px] shrink-0 md:static md:h-[calc(100vh-32px)] md:ml-4 md:my-4 rounded-[22px] portal-sidebar-gradient text-white shadow-[0_18px_42px_rgba(23,47,85,0.2)] overflow-hidden"
    >
      {/* Brand Header */}
      <div className="px-5 pt-5 pb-4 border-b border-white/10">
        <Link href="/" className="flex items-center gap-3 group">
          <span className="h-10 w-10 rounded-xl bg-white p-1.5 grid place-items-center shadow-sm shrink-0">
            <img
              src="/logo.png"
              alt="SY Financial Services"
              className="h-full w-full object-contain"
            />
          </span>
          <span className="leading-tight min-w-0">
            <span className="block text-sm font-extrabold tracking-tight text-white truncate">
              SY Financial Services
            </span>
            <span className="block text-[10px] font-semibold tracking-[0.12em] text-[#6EE7B7] uppercase mt-0.5">
              Customer Portal
            </span>
          </span>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto no-scrollbar" aria-label="Customer dashboard">
        {navItems.map((item) => {
          const Icon = item.icon
          const active = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href)
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center justify-between px-3.5 py-2.5 text-[13px] rounded-xl transition-all ${
                active
                  ? 'bg-[#00A878] text-white font-semibold shadow-[0_8px_20px_rgba(0,168,120,0.35)]'
                  : 'text-white/80 font-medium hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon size={17} strokeWidth={active ? 2.2 : 1.85} className="shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.href === '/dashboard/notifications' && unreadCount > 0 && (
                <span
                  className={`px-2 py-0.5 text-[10px] font-bold rounded-full shrink-0 ${
                    active ? 'bg-white text-[#172F55]' : 'bg-[#00A878] text-white'
                  }`}
                >
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </Link>
          )
        })}
      </nav>

      {/* Logout Fixed at Bottom */}
      <div className="p-3 border-t border-white/10">
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 text-[13px] font-medium text-white/85 hover:bg-white/10 hover:text-white rounded-xl transition-colors cursor-pointer"
        >
          <LogOut size={17} />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  )
}

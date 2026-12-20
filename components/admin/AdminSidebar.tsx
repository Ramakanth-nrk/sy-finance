'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  BarChart3,
  Bell,
  Briefcase,
  CalendarClock,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react'

const adminNavItems = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { href: '/admin/applications', label: 'Applications', icon: FileText, exact: false },
  { href: '/admin/credit-health', label: 'Credit Health', icon: ShieldCheck, exact: false },
  { href: '/admin/customers', label: 'Customers', icon: Users, exact: false },
  { href: '/admin/advisors', label: 'Advisors', icon: UserCheck, exact: false },
  { href: '/admin/services', label: 'Services', icon: Briefcase, exact: false },
  { href: '/admin/checklists', label: 'Document Checklists', icon: ClipboardCheck, exact: false },
  { href: '/admin/follow-ups', label: 'Follow-ups', icon: CalendarClock, exact: false },
  { href: '/admin/notifications', label: 'Notifications', icon: Bell, exact: false },
  { href: '/admin/reports', label: 'Reports', icon: BarChart3, exact: false },
  { href: '/admin/settings', label: 'Settings', icon: Settings, exact: false },
]

interface AdminSidebarProps {
  open: boolean
  onClose: () => void
  onLogout: () => void
  unreadCount?: number
}

export default function AdminSidebar({
  open,
  onClose,
  onLogout,
  unreadCount = 0,
}: AdminSidebarProps) {
  const pathname = usePathname()

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-[#082B51]/40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 portal-sidebar-gradient text-white flex flex-col transition-transform duration-200 lg:static lg:h-[calc(100vh-24px)] lg:ml-3 lg:my-3 lg:rounded-3xl lg:shrink-0 lg:translate-x-0 shadow-[0_20px_50px_rgba(23,47,85,0.22)] overflow-hidden ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-[78px] px-5 flex items-center justify-between border-b border-white/10 shrink-0">
          <Link href="/admin" className="flex items-center gap-3 min-w-0" onClick={onClose}>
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
              <span className="block text-[10px] font-semibold tracking-[0.14em] text-[#6EE7B7] uppercase mt-0.5">
                Super Admin
              </span>
            </span>
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="lg:hidden p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 px-3.5 py-3.5 space-y-1 overflow-y-auto no-scrollbar" aria-label="Admin navigation">
          {adminNavItems.map((item) => {
            const Icon = item.icon
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={`flex items-center justify-between px-4 py-3 text-[15px] rounded-xl transition-all ${
                  active
                    ? 'bg-[#00A878] text-white font-semibold shadow-[0_8px_20px_rgba(0,168,120,0.35)]'
                    : 'text-white/85 font-medium hover:bg-white/12 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3.5">
                  <Icon size={19} strokeWidth={active ? 2.2 : 1.9} />
                  <span>{item.label}</span>
                </span>
                {item.href === '/admin/notifications' && unreadCount > 0 && (
                  <span
                    className={`px-2 py-0.5 text-xs font-mono font-bold rounded-full ${
                      active ? 'bg-white text-[#14243A]' : 'bg-[#00A878] text-white'
                    }`}
                  >
                    {unreadCount}
                  </span>
                )}
              </Link>
            )
          })}
        </nav>

        <div className="p-3.5 border-t border-white/10 shrink-0">
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-3.5 px-4 py-3 text-[15px] font-medium text-white/85 hover:bg-white/12 hover:text-white rounded-xl transition-colors cursor-pointer"
          >
            <LogOut size={19} />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  )
}

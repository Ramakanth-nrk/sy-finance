'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Bell,
  ChevronDown,
  FileText,
  Headset,
  LogOut,
  UserRound,
} from 'lucide-react'
import { AuthUser, resolveBackendAssetUrl } from '@/lib/api'

interface CustomerHeaderProps {
  user: AuthUser
  unreadCount?: number
  onLogout: () => void
}

function getPageContext(pathname: string): { title: string; breadcrumb: string } {
  if (pathname === '/dashboard') {
    return { title: 'Dashboard', breadcrumb: 'Overview' }
  }
  if (pathname.startsWith('/dashboard/applications/')) {
    return { title: 'Application Details', breadcrumb: 'My Applications / Details' }
  }
  if (pathname.startsWith('/dashboard/applications')) {
    return { title: 'My Applications', breadcrumb: 'My Applications' }
  }
  if (pathname.startsWith('/dashboard/new-enquiry')) {
    return { title: 'New Enquiry', breadcrumb: 'New Service Enquiry' }
  }
  if (pathname.startsWith('/dashboard/notifications')) {
    return { title: 'Notifications', breadcrumb: 'Notifications' }
  }
  if (pathname.startsWith('/dashboard/profile')) {
    return { title: 'My Profile', breadcrumb: 'My Profile' }
  }
  if (pathname.startsWith('/dashboard/support')) {
    return { title: 'Support', breadcrumb: 'Support' }
  }
  return { title: 'Customer Portal', breadcrumb: 'Dashboard' }
}

export default function CustomerHeader({
  user,
  unreadCount = 0,
  onLogout,
}: CustomerHeaderProps) {
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)

  const { title, breadcrumb } = getPageContext(pathname)
  const firstName = user.fullName.split(' ').filter(Boolean)[0] || user.fullName
  const photoUrl = resolveBackendAssetUrl(user.customerProfile?.profilePhotoUrl)
  const initials = user.fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <header className="fixed top-0 left-0 right-0 z-40 md:sticky md:top-0 md:z-30 md:px-6 lg:px-8 md:pt-4">
      <div className="bg-white/95 backdrop-blur-md border-b md:border border-[#E2E8F0] rounded-b-[18px] md:rounded-[18px] shadow-[0_4px_18px_rgba(23,47,85,0.06)] h-[60px] md:h-[70px] px-4 sm:px-5 flex items-center justify-between gap-3">
        {/* Mobile: SY Logo + Page Title */}
        <div className="flex items-center gap-2.5 min-w-0 md:hidden">
          <Link
            href="/dashboard"
            className="h-9 w-9 rounded-xl bg-[#F4F7FC] border border-[#E2E8F0] p-1 grid place-items-center shrink-0"
          >
            <img
              src="/logo.png"
              alt="SY Financial Services"
              className="h-full w-full object-contain"
            />
          </Link>
          <div className="min-w-0">
            <p className="text-[14px] font-extrabold text-[#172F55] leading-tight truncate m-0">
              {title}
            </p>
            <p className="text-[11px] text-[#64748B] leading-tight truncate m-0 mt-0.5">
              Hi, {firstName}
            </p>
          </div>
        </div>

        {/* Desktop & Tablet: Breadcrumb + Welcome */}
        <div className="hidden md:flex flex-col min-w-0">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#00A878]">
            Customer Portal / {breadcrumb}
          </span>
          <p className="text-sm font-bold text-[#172F55] truncate m-0 mt-0.5">
            Welcome back, {firstName}
          </p>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <Link
            href="/dashboard/new-enquiry"
            className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl fintech-btn-primary text-xs whitespace-nowrap"
          >
            New Service Enquiry <ArrowUpRight size={14} />
          </Link>

          <Link
            href="/dashboard/notifications"
            aria-label="Notifications"
            className="relative grid h-9 w-9 place-items-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#172F55] hover:border-[#00A878] hover:text-[#00A878] transition-colors"
          >
            <Bell size={17} />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 grid h-4 min-w-4 px-1 place-items-center rounded-full bg-[#00A878] text-[9px] font-bold text-white shadow-xs">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </Link>

          {/* Profile Dropdown (Desktop & Tablet) */}
          <div className="relative hidden md:block" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-label="Open profile menu"
              className="flex items-center gap-2 pl-2 pr-2.5 py-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#292D91]/35 transition-colors cursor-pointer"
            >
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt={user.fullName}
                  className="h-7 w-7 rounded-full object-cover border border-[#CBD5E1]"
                />
              ) : (
                <span className="grid h-7 w-7 place-items-center rounded-full bg-[#172F55] text-white text-[11px] font-bold">
                  {initials || 'CU'}
                </span>
              )}
              <span className="text-xs font-semibold text-[#172F55] max-w-[120px] truncate">
                {firstName}
              </span>
              <ChevronDown
                size={14}
                className={`text-[#64748B] transition-transform ${menuOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_14px_34px_rgba(23,47,85,0.12)] p-1.5 z-50">
                <div className="px-3 py-2 border-b border-[#E2E8F0] mb-1">
                  <p className="text-xs font-bold text-[#172F55] truncate m-0">{user.fullName}</p>
                  <p className="text-[11px] font-mono text-[#64748B] truncate m-0 mt-0.5">
                    {user.mobile}
                  </p>
                </div>
                <Link
                  href="/dashboard/profile"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#172F55] hover:bg-[#F4F7FC]"
                >
                  <UserRound size={14} className="text-[#00A878]" /> My Profile
                </Link>
                <Link
                  href="/dashboard/applications"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#172F55] hover:bg-[#F4F7FC]"
                >
                  <FileText size={14} className="text-[#292D91]" /> My Applications
                </Link>
                <Link
                  href="/dashboard/support"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#172F55] hover:bg-[#F4F7FC]"
                >
                  <Headset size={14} className="text-[#00A878]" /> Support
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    onLogout()
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 mt-1 border-t border-[#E2E8F0] rounded-b-xl text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  <LogOut size={14} /> Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}

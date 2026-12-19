'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { FormEvent, useState } from 'react'
import { Bell, Menu, Search } from 'lucide-react'
import { AuthUser } from '@/lib/api'

interface AdvisorHeaderProps {
  user: AuthUser
  unreadCount?: number
  onOpenSidebar: () => void
}

export default function AdvisorHeader({
  user,
  unreadCount = 0,
  onOpenSidebar,
}: AdvisorHeaderProps) {
  const router = useRouter()
  const [quickSearch, setQuickSearch] = useState('')

  const initials = user.fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')

  function handleQuickSearch(e: FormEvent) {
    e.preventDefault()
    const q = quickSearch.trim()
    router.push(q ? `/advisor/applications?search=${encodeURIComponent(q)}` : '/advisor/applications')
  }

  return (
    <div className="sticky top-0 z-30 pt-3 px-4 sm:px-8 max-w-[1360px] w-full mx-auto">
      <header className="min-h-[72px] rounded-2xl bg-white/92 backdrop-blur-md border border-slate-200/80 shadow-[0_8px_28px_rgba(20,36,58,0.06)] px-4 sm:px-6 py-3 flex items-center justify-between gap-4 w-full">
        <div className="flex items-center gap-3.5 min-w-0">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label="Open navigation"
            className="lg:hidden grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 text-[#14243A] bg-white hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Menu size={20} />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <p className="text-[15px] sm:text-base font-extrabold tracking-tight text-[#14243A] leading-tight truncate">
                Advisor Workspace
              </p>
              <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-bold text-[#00916E] shrink-0">
                <span className="h-1.5 w-1.5 rounded-full bg-[#00A878]" />
                Live
              </span>
            </div>
            <p className="text-[13px] text-slate-600 hidden sm:block mt-0.5 truncate">
              Assigned Enquiries · Customer Follow-ups
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <form onSubmit={handleQuickSearch} className="hidden xl:block relative w-56">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
              placeholder="Search enquiries..."
              aria-label="Quick search assigned enquiries"
              className="w-full h-10 pl-10 pr-4 rounded-full border border-slate-200/90 bg-slate-50/70 text-sm text-[#14243A] placeholder:text-slate-500 focus:bg-white focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none transition-all"
            />
          </form>

          <Link
            href="/advisor/notifications"
            aria-label="Notifications"
            className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200/90 bg-slate-50/70 text-[#14243A] hover:border-[#00A878] hover:bg-white hover:text-[#00A878] hover:shadow-sm transition-all"
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 grid h-5 min-w-5 px-1 place-items-center rounded-full bg-[#00A878] text-[10px] font-bold text-white ring-2 ring-white shadow-sm">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </Link>

          <Link
            href="/advisor/profile"
            className="flex items-center gap-2.5 rounded-full border border-slate-200/90 bg-slate-50/70 p-1 sm:pr-4 hover:bg-white transition-colors min-w-0"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#172F55] to-[#292A87] text-white text-xs font-bold shadow-sm">
              {initials || 'AD'}
            </span>
            <div className="hidden sm:block text-left min-w-0 max-w-[190px]">
              <p className="text-sm font-bold text-[#14243A] leading-tight truncate">{user.fullName}</p>
              <p className="text-[11px] text-slate-600 leading-tight mt-0.5 truncate">{user.email}</p>
            </div>
          </Link>
        </div>
      </header>
    </div>
  )
}

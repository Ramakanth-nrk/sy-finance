'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { ArrowRight, CalendarClock, Loader2 } from 'lucide-react'
import { getAdvisorDashboard, StaffApplicationRow } from '@/lib/api'
import { useAutoRefresh } from '@/lib/useAutoRefresh'
import { useAdvisorPortal } from '@/components/advisor/AdvisorPortalContext'
import AdvisorStats from '@/components/advisor/AdvisorStats'
import AssignedApplications from '@/components/advisor/AssignedApplications'
import { formatDateTime } from '@/components/customer/statusUtils'

export default function AdvisorDashboardPage() {
  const { user, setUnreadCount } = useAdvisorPortal()
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({
    assignedApplications: 0,
    newAssignedApplications: 0,
    pendingCallbacks: 0,
    followUpsDue: 0,
    inProgress: 0,
    completed: 0,
    unreadNotifications: 0,
  })
  const [recentApplications, setRecentApplications] = useState<StaffApplicationRow[]>([])
  const [upcomingFollowUps, setUpcomingFollowUps] = useState<
    Array<{
      id: string
      scheduledAt: string
      nextSteps: string | null
      application: {
        id: string
        referenceId: string
        customer: { user: { fullName: string; mobile: string } }
      }
    }>
  >([])
  const [permittedServices, setPermittedServices] = useState<Array<{ id: string; name: string }>>([])

  const refreshDashboard = useCallback(async () => {
    try {
      const res = await getAdvisorDashboard()
      setStats(res.stats)
      setUnreadCount(res.stats.unreadNotifications)
      setRecentApplications(res.recentApplications)
      setUpcomingFollowUps(res.upcomingFollowUps)
      setPermittedServices(res.permittedServices)
    } finally {
      setLoading(false)
    }
  }, [setUnreadCount])

  useEffect(() => {
    void refreshDashboard()
  }, [refreshDashboard])

  useAutoRefresh(refreshDashboard, 5000, !loading)

  if (loading) {
    return (
      <div className="fintech-card p-12 flex items-center justify-center gap-3 text-sm font-medium text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-[#00A878]" />
        Loading advisor dashboard...
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="fintech-card p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div>
          <span className="text-xs font-bold tracking-[0.14em] uppercase text-[#00916E]">
            ADVISOR OVERVIEW
          </span>
          <h1 className="mt-1.5 text-2xl sm:text-[32px] font-extrabold tracking-tight text-[#14243A]">
            Welcome, <em>{user.fullName}</em>
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600">
            Your assigned customer enquiries, upcoming callbacks, and permitted services.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/advisor/follow-ups"
            className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#14243A] hover:border-[#292A87] hover:bg-slate-50 transition-all"
          >
            Follow-ups
          </Link>
          <Link
            href="/advisor/applications"
            className="fintech-btn-primary inline-flex items-center justify-center gap-2 min-h-[46px] px-6 rounded-xl text-sm !text-white"
          >
            My Applications <ArrowRight size={17} />
          </Link>
        </div>
      </div>

      <AdvisorStats stats={stats} />

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-[#14243A]">Assigned Applications</h2>
          <Link
            href="/advisor/applications"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#292A87] hover:text-[#00A878] transition-colors"
          >
            View all assigned <ArrowRight size={15} />
          </Link>
        </div>
        <AssignedApplications applications={recentApplications} />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="fintech-card p-6 sm:p-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#14243A]">Upcoming Follow-ups</h2>
            <Link
              href="/advisor/follow-ups"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#292A87] hover:text-[#00A878] transition-colors"
            >
              View all <ArrowRight size={14} />
            </Link>
          </div>
          {upcomingFollowUps.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-600">
              <CalendarClock className="mx-auto h-7 w-7 text-slate-400 mb-2.5" />
              No follow-ups scheduled.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcomingFollowUps.map((fu) => (
                <li key={fu.id} className="py-3.5 text-sm flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#14243A]">
                      {fu.application.referenceId} · {fu.application.customer.user.fullName}
                    </p>
                    <p className="font-mono text-[13px] text-slate-600 mt-0.5">
                      {fu.application.customer.user.mobile}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#00916E] shrink-0">
                    {formatDateTime(fu.scheduledAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="fintech-card p-6 sm:p-7 space-y-4">
          <h2 className="text-lg font-bold text-[#14243A]">Permitted Services</h2>
          {permittedServices.length === 0 ? (
            <p className="text-sm text-slate-600">
              No specific service permissions have been assigned yet. Contact your Super Admin.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2.5">
              {permittedServices.map((svc) => (
                <span
                  key={svc.id}
                  className="px-3.5 py-1.5 rounded-full bg-slate-50 border border-slate-200 text-sm font-semibold text-[#14243A]"
                >
                  {svc.name}
                </span>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

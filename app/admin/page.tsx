'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { ArrowRight, CalendarClock, Loader2 } from 'lucide-react'
import { AdminDashboardStats, getAdminDashboard, StaffApplicationRow } from '@/lib/api'
import { useAutoRefresh } from '@/lib/useAutoRefresh'
import { useAdminPortal } from '@/components/admin/AdminPortalContext'
import AdminStats from '@/components/admin/AdminStats'
import ApplicationTable from '@/components/admin/ApplicationTable'
import { formatDateTime, getStatusMeta } from '@/components/customer/statusUtils'

const EMPTY_STATS: AdminDashboardStats = {
  totalApplications: 0,
  newApplications: 0,
  pendingCallbacks: 0,
  contactedCustomers: 0,
  documentsPending: 0,
  inProgress: 0,
  completed: 0,
  unreadNotifications: 0,
  pendingFollowUps: 0,
}

export default function AdminDashboardPage() {
  const { user, setUnreadCount } = useAdminPortal()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [stats, setStats] = useState<AdminDashboardStats>(EMPTY_STATS)
  const [recentApplications, setRecentApplications] = useState<StaffApplicationRow[]>([])
  const [recentActivities, setRecentActivities] = useState<
    Array<{
      id: string
      toStatus: StaffApplicationRow['currentStatus']
      remarks: string | null
      createdAt: string
      application: { id: string; referenceId: string }
      changedBy: { fullName: string } | null
    }>
  >([])
  const [statusDistribution, setStatusDistribution] = useState<
    Array<{ status: StaffApplicationRow['currentStatus']; count: number }>
  >([])
  const [categoryDistribution, setCategoryDistribution] = useState<
    Array<{ category: string; count: number }>
  >([])
  const [upcomingFollowUps, setUpcomingFollowUps] = useState<
    Array<{
      id: string
      scheduledAt: string
      nextSteps: string | null
      application: { id: string; referenceId: string; customer: { user: { fullName: string } } }
      advisor: { fullName: string }
    }>
  >([])

  const refreshDashboard = useCallback(async (silent = false) => {
    try {
      const res = await getAdminDashboard()
      setStats(res.stats)
      setUnreadCount(res.stats.unreadNotifications)
      setRecentApplications(res.recentApplications)
      setRecentActivities(res.recentActivities)
      setStatusDistribution(res.statusDistribution)
      setCategoryDistribution(res.categoryDistribution)
      setUpcomingFollowUps(res.upcomingFollowUps)
      if (!silent) setError('')
    } catch {
      if (!silent) setError('Unable to load admin dashboard metrics.')
    } finally {
      setLoading(false)
    }
  }, [setUnreadCount])

  useEffect(() => {
    void refreshDashboard(false)
  }, [refreshDashboard])

  useAutoRefresh(() => refreshDashboard(true), 5000, !loading)

  if (loading) {
    return (
      <div className="fintech-card p-12 flex items-center justify-center gap-3 text-sm font-medium text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-[#00A878]" />
        Loading dashboard metrics...
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="fintech-card p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div>
          <span className="text-xs font-bold tracking-[0.14em] uppercase text-[#00916E]">
            SUPER ADMIN OVERVIEW
          </span>
          <h1 className="mt-1.5 text-2xl sm:text-[32px] font-extrabold tracking-tight text-[#14243A]">
            Welcome, <em>{user.fullName}</em>
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600">
            Live overview of customer enquiries, advisor assignments, and follow-ups.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/admin/advisors"
            className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#14243A] hover:border-[#292A87] hover:bg-slate-50 transition-all"
          >
            Manage Advisors
          </Link>
          <Link
            href="/admin/applications"
            className="fintech-btn-primary inline-flex items-center justify-center gap-2 min-h-[46px] px-6 rounded-xl text-sm"
          >
            View Applications <ArrowRight size={17} />
          </Link>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800">
          {error}
        </div>
      )}

      <AdminStats stats={stats} />

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-[#14243A]">Recent Applications</h2>
          <Link
            href="/admin/applications"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#292A87] hover:text-[#00A878] transition-colors"
          >
            All applications <ArrowRight size={15} />
          </Link>
        </div>
        <ApplicationTable
          applications={recentApplications}
          emptyMessage="No customer enquiries have been submitted yet."
        />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="fintech-card p-6 sm:p-7 space-y-4">
          <h2 className="text-lg font-bold text-[#14243A]">
            Application Status Distribution
          </h2>
          {statusDistribution.length === 0 ? (
            <p className="text-sm text-slate-600">No application status data yet.</p>
          ) : (
            <div className="space-y-1">
              {statusDistribution.map((row) => {
                const meta = getStatusMeta(row.status)
                return (
                  <div
                    key={row.status}
                    className="flex items-center justify-between text-sm py-2.5 border-b border-slate-100 last:border-0"
                  >
                    <span className="text-[#14243A] font-semibold">{meta.label}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 font-mono text-sm font-bold text-[#00916E]">
                      {row.count}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section className="fintech-card p-6 sm:p-7 space-y-4">
          <h2 className="text-lg font-bold text-[#14243A]">
            Service Category Distribution
          </h2>
          {categoryDistribution.length === 0 ? (
            <p className="text-sm text-slate-600">No category data available.</p>
          ) : (
            <div className="space-y-1">
              {categoryDistribution.map((row) => (
                <div
                  key={row.category}
                  className="flex items-center justify-between text-sm py-2.5 border-b border-slate-100 last:border-0"
                >
                  <span className="text-[#14243A] font-semibold">{row.category}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 font-mono text-sm font-bold text-[#14243A]">
                    {row.count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="fintech-card p-6 sm:p-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#14243A]">Pending Follow-ups</h2>
            <span className="px-3 py-1 rounded-full bg-emerald-50 font-mono text-xs font-bold text-[#00916E]">
              {stats.pendingFollowUps} scheduled
            </span>
          </div>
          {upcomingFollowUps.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-600">
              <CalendarClock className="mx-auto h-7 w-7 text-slate-400 mb-2.5" />
              No upcoming follow-ups scheduled yet.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcomingFollowUps.map((fu) => (
                <li key={fu.id} className="py-3.5 text-sm flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#14243A]">
                      {fu.application.referenceId} · {fu.application.customer.user.fullName}
                    </p>
                    <p className="text-[13px] text-slate-600 mt-0.5">Advisor: {fu.advisor.fullName}</p>
                  </div>
                  <span className="font-mono text-xs font-medium text-slate-600">
                    {formatDateTime(fu.scheduledAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="fintech-card p-6 sm:p-7 space-y-4">
          <h2 className="text-lg font-bold text-[#14243A]">Recent Activity</h2>
          {recentActivities.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-600">
              No recent status updates recorded yet.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentActivities.map((act) => (
                <li key={act.id} className="py-3.5 text-sm flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#14243A]">
                      {act.application.referenceId} → {getStatusMeta(act.toStatus).label}
                    </p>
                    <p className="text-[13px] text-slate-600 mt-0.5">
                      {act.changedBy?.fullName || 'System'}
                      {act.remarks ? ` · ${act.remarks}` : ''}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-medium text-slate-600 shrink-0">
                    {formatDateTime(act.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}

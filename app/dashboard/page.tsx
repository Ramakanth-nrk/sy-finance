'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { ArrowRight, ArrowUpRight, FileText, Loader2 } from 'lucide-react'
import {
  CustomerApplicationSummary,
  getCustomerDashboard,
} from '@/lib/api'
import { useAutoRefresh } from '@/lib/useAutoRefresh'
import ApplicationCard from '@/components/customer/ApplicationCard'
import { useCustomerPortal } from '@/components/customer/CustomerPortalContext'
import DashboardStats from '@/components/customer/DashboardStats'

export default function CustomerDashboardPage() {
  const { user, setUnreadCount } = useCustomerPortal()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [stats, setStats] = useState({
    totalApplications: 0,
    activeApplications: 0,
    completedApplications: 0,
    unreadNotifications: 0,
  })
  const [recentApplications, setRecentApplications] = useState<CustomerApplicationSummary[]>([])

  const refreshDashboard = useCallback(async (silent = false) => {
    try {
      const res = await getCustomerDashboard()
      setStats(res.stats)
      setUnreadCount(res.stats.unreadNotifications)
      setRecentApplications(res.recentApplications)
      if (!silent) setError('')
    } catch {
      if (!silent) setError('Unable to load dashboard summary right now.')
    } finally {
      setLoading(false)
    }
  }, [setUnreadCount])

  useEffect(() => {
    void refreshDashboard(false)
  }, [refreshDashboard])

  useAutoRefresh(() => refreshDashboard(true), 5000, !loading)

  return (
    <div className="space-y-6 sm:space-y-7 animate-fade-up">
      {/* Welcome Floating Card */}
      <div className="fintech-card p-5 sm:p-7 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-gradient-to-br from-[#00A878]/12 to-[#292D91]/10 blur-2xl"
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-[#00A878]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00A878]" />
              WELCOME BACK
            </span>
            <h1 className="mt-1 text-xl sm:text-3xl font-extrabold tracking-tight text-[#172F55] m-0">
              Hello, {user.fullName}
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-[#64748B] m-0">
              Track your enquiries, view status updates, and keep your contact details current.
            </p>
          </div>

          <Link
            href="/dashboard/new-enquiry"
            className="fintech-btn-primary inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-xs sm:text-sm shrink-0 self-start sm:self-center"
          >
            New Service Enquiry <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-800"
        >
          {error}
        </div>
      )}

      <DashboardStats
        totalApplications={stats.totalApplications}
        activeApplications={stats.activeApplications}
        completedApplications={stats.completedApplications}
      />

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-[#172F55] m-0">
              Recent Application Activity
            </h2>
            <p className="text-xs text-[#64748B] m-0 mt-1">
              Your most recently updated enquiries.
            </p>
          </div>
          <Link
            href="/dashboard/applications"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#292D91] hover:text-[#00A878] transition-colors shrink-0"
          >
            View all <ArrowRight size={14} />
          </Link>
        </div>

        {loading ? (
          <div className="fintech-card p-8 flex items-center justify-center gap-2 text-xs text-[#64748B]">
            <Loader2 className="h-4 w-4 animate-spin text-[#00A878]" />
            Loading recent enquiries...
          </div>
        ) : recentApplications.length === 0 ? (
          <div className="fintech-card p-8 sm:p-10 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#F4F7FC] text-[#292D91]">
              <FileText className="h-6 w-6" />
            </span>
            <h3 className="mt-3.5 text-base font-extrabold text-[#172F55] m-0">
              No enquiries submitted yet
            </h3>
            <p className="mt-1.5 text-xs sm:text-sm text-[#64748B] max-w-md mx-auto leading-relaxed">
              Explore our financial services and submit an enquiry. Our team will reach out to guide you through the next steps.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link
                href="/services"
                className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] text-xs font-semibold text-[#172F55] hover:border-[#292D91]/40 transition-colors"
              >
                Explore Services
              </Link>
              <Link
                href="/dashboard/new-enquiry"
                className="fintech-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs"
              >
                Make an Enquiry <ArrowUpRight size={15} />
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {recentApplications.map((application) => (
              <ApplicationCard key={application.id} application={application} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { ArrowUpRight, FileText, Loader2 } from 'lucide-react'
import { CustomerApplicationSummary, getCustomerApplications } from '@/lib/api'
import { useAutoRefresh } from '@/lib/useAutoRefresh'
import ApplicationCard from '@/components/customer/ApplicationCard'

export default function CustomerApplicationsPage() {
  const [applications, setApplications] = useState<CustomerApplicationSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const refreshApplications = useCallback(async (silent = false) => {
    try {
      const res = await getCustomerApplications()
      setApplications(res.applications)
      if (!silent) setError('')
    } catch {
      if (!silent) setError('Unable to load your applications right now.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshApplications(false)
  }, [refreshApplications])

  useAutoRefresh(() => refreshApplications(true), 5000, !loading)

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="fintech-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-block text-[11px] font-bold uppercase tracking-[0.1em] text-[#00A878]">
            MY APPLICATIONS
          </span>
          <h1 className="mt-1 text-xl sm:text-3xl font-extrabold tracking-tight text-[#172F55] m-0">
            Your Enquiries
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-[#64748B] m-0">
            View the status and timeline of each financial service enquiry you have submitted.
          </p>
        </div>
        <Link
          href="/dashboard/new-enquiry"
          className="fintech-btn-primary inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-xs sm:text-sm self-start sm:self-center shrink-0"
        >
          New Enquiry <ArrowUpRight size={16} />
        </Link>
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
          Loading your applications...
        </div>
      ) : applications.length === 0 ? (
        <div className="fintech-card p-10 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#F4F7FC] text-[#292D91]">
            <FileText className="h-6 w-6" />
          </span>
          <h2 className="mt-3.5 text-base font-extrabold text-[#172F55] m-0">
            No applications found
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-[#64748B] max-w-md mx-auto leading-relaxed">
            Once you submit a service enquiry, it will appear here with a unique reference ID and live status updates.
          </p>
          <Link
            href="/dashboard/new-enquiry"
            className="fintech-btn-primary inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl text-xs sm:text-sm mt-5"
          >
            Submit an Enquiry <ArrowUpRight size={15} />
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {applications.map((app) => (
            <ApplicationCard key={app.id} application={app} />
          ))}
        </div>
      )}
    </div>
  )
}

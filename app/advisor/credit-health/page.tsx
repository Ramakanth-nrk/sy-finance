'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { Loader2, Search } from 'lucide-react'
import {
  CreditHealthStatus,
  getAdvisorCreditHealthRequests,
  StaffCreditHealthRequest,
} from '@/lib/api'
import { useAutoRefresh } from '@/lib/useAutoRefresh'
import { formatDate } from '@/components/customer/statusUtils'
import CustomSelect from '@/components/ui/CustomSelect'
import { formatInr, getCreditHealthStatusMeta } from '@/components/credit-health/creditHealthUtils'

const ALL_STATUSES: CreditHealthStatus[] = [
  'NEW',
  'CONTACT_PENDING',
  'CONTACTED',
  'UNDER_REVIEW',
  'GUIDANCE_PROVIDED',
  'COMPLETED',
  'CANCELLED',
]

export default function AdvisorCreditHealthPage() {
  const [requests, setRequests] = useState<StaffCreditHealthRequest[]>([])
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)

  const loadRequests = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const res = await getAdvisorCreditHealthRequests({
        search: search.trim() || undefined,
        status: status || undefined,
      })
      setRequests(res.requests)
    } finally {
      if (!silent) setLoading(false)
    }
  }, [search, status])

  useEffect(() => {
    void loadRequests(false)
  }, [loadRequests])

  useAutoRefresh(() => loadRequests(true), 5000, !loading)

  return (
    <div className="space-y-6">
      <div className="fintech-card p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="min-w-0 flex-1">
          <span className="text-xs font-bold tracking-[0.14em] uppercase text-[#00916E]">
            CREDIT HEALTH
          </span>
          <h1 className="mt-1.5 text-2xl sm:text-[32px] font-extrabold tracking-tight text-[#14243A]">
            Assigned Credit Health Requests
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600">
            Review assigned customer credit guidance requests, record notes, and share customer-visible updates.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto shrink-0">
          <div className="relative h-[42px] w-full sm:w-60">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search CH ref, name, mobile..."
              className="h-[42px] w-full min-w-0 pl-10 pr-4 rounded-full border border-slate-200 bg-slate-50/70 text-sm text-[#14243A] placeholder:text-slate-500 focus:bg-white focus:border-[#00A878] focus:outline-none"
            />
          </div>

          <CustomSelect
            size="sm"
            fullWidth={false}
            className="w-full sm:w-48"
            triggerClassName="rounded-full"
            ariaLabel="Filter Credit Health requests by status"
            value={status}
            onChange={setStatus}
            options={[
              { value: '', label: 'All Statuses' },
              ...ALL_STATUSES.map((s) => ({
                value: s,
                label: s.replaceAll('_', ' '),
              })),
            ]}
          />
        </div>
      </div>

      {loading ? (
        <div className="fintech-card p-12 flex items-center justify-center gap-3 text-sm font-medium text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-[#00A878]" />
          Loading assigned Credit Health requests...
        </div>
      ) : requests.length === 0 ? (
        <div className="fintech-card p-12 text-center text-sm font-medium text-slate-600">
          No Credit Health requests are currently assigned to you.
        </div>
      ) : (
        <div className="fintech-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <th className="py-3.5 px-5">Reference #</th>
                  <th className="py-3.5 px-5">Customer</th>
                  <th className="py-3.5 px-5">Service &amp; Fee</th>
                  <th className="py-3.5 px-5">Contact</th>
                  <th className="py-3.5 px-5">Submitted</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {requests.map((req) => {
                  const meta = getCreditHealthStatusMeta(req.status)
                  return (
                    <tr key={req.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-4 px-5 font-mono font-bold text-[#00916E] whitespace-nowrap">
                        {req.referenceNumber}
                      </td>
                      <td className="py-4 px-5">
                        <p className="font-semibold text-[#14243A]">{req.fullName}</p>
                        <p className="text-[13px] font-mono text-slate-600 mt-0.5">{req.mobile}</p>
                      </td>
                      <td className="py-4 px-5">
                        <p className="font-semibold text-[#14243A]">{req.serviceNameSnapshot}</p>
                        <p className="text-[13px] text-slate-600 mt-0.5">
                          {formatInr(req.servicePriceSnapshot)}
                        </p>
                      </td>
                      <td className="py-4 px-5 text-slate-700 font-medium">
                        {req.preferredContactMethod} · {req.preferredContactTime || 'Anytime'}
                      </td>
                      <td className="py-4 px-5 text-slate-600 whitespace-nowrap">
                        {formatDate(req.createdAt)}
                      </td>
                      <td className="py-4 px-5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <Link
                          href={`/advisor/credit-health/${req.id}`}
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-slate-100 text-sm font-semibold text-[#14243A] hover:bg-[#292D91] hover:!text-white transition-all"
                        >
                          Open →
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

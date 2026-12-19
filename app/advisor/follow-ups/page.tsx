'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { CalendarClock, Loader2 } from 'lucide-react'
import {
  getAdvisorFollowUpsFiltered,
  StaffFollowUpRow,
  updateAdvisorFollowUp,
} from '@/lib/api'
import { useAutoRefresh } from '@/lib/useAutoRefresh'
import { formatDateTime } from '@/components/customer/statusUtils'

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'today', label: 'Today' },
  { key: 'upcoming', label: 'Upcoming' },
]

export default function AdvisorFollowUpsPage() {
  const [filter, setFilter] = useState('all')
  const [followUps, setFollowUps] = useState<StaffFollowUpRow[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const res = await getAdvisorFollowUpsFiltered(filter)
      setFollowUps(res.followUps)
    } finally {
      if (!silent) setLoading(false)
    }
  }, [filter])

  useEffect(() => {
    void load(false)
  }, [load])

  useAutoRefresh(() => load(true), 5000, !loading)

  return (
    <div className="space-y-6">
      <div className="fintech-card p-6 sm:p-7">
        <span className="text-xs font-bold tracking-[0.14em] uppercase text-[#00916E]">
          FOLLOW-UPS
        </span>
        <h1 className="mt-1.5 text-2xl sm:text-[32px] font-extrabold tracking-tight text-[#14243A]">
          My Scheduled Follow-ups
        </h1>
        <p className="mt-1.5 text-sm sm:text-base text-slate-600">
          Track your overdue, today&apos;s, and upcoming customer callbacks.
        </p>
      </div>

      <div className="flex flex-wrap gap-2.5">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={`px-5 py-2.5 rounded-full text-sm font-semibold border cursor-pointer transition-all ${
              filter === f.key
                ? 'bg-[#14243A] text-white border-[#14243A] shadow-sm'
                : 'bg-white text-[#14243A] border-slate-200 hover:border-[#292A87]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="fintech-card p-12 flex items-center justify-center gap-3 text-sm font-medium text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-[#00A878]" />
          Loading follow-ups...
        </div>
      ) : followUps.length === 0 ? (
        <div className="fintech-card p-12 text-center text-sm font-medium text-slate-600">
          <CalendarClock className="mx-auto h-8 w-8 text-slate-400 mb-3" />
          No follow-ups in this view.
        </div>
      ) : (
        <div className="fintech-card divide-y divide-slate-100 overflow-hidden">
          {followUps.map((fu) => (
            <div
              key={fu.id}
              className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm hover:bg-slate-50/70 transition-colors"
            >
              <div>
                <Link
                  href={`/advisor/applications/${fu.application.id}`}
                  className="font-mono font-bold text-[#00916E] hover:underline"
                >
                  {fu.application.referenceId}
                </Link>
                <p className="font-bold text-[#14243A] mt-1">
                  {fu.application.customer.user.fullName} · {fu.application.service.name}
                </p>
                <p className="text-[13px] text-slate-600 mt-0.5">
                  {formatDateTime(fu.scheduledAt)} · {fu.status}
                  {fu.callOutcome ? ` (${fu.callOutcome.replaceAll('_', ' ')})` : ''}
                </p>
                {fu.nextSteps && <p className="text-[#14243A] mt-1.5 font-medium">{fu.nextSteps}</p>}
              </div>

              {(fu.status === 'PENDING' || fu.status === 'SCHEDULED') && (
                <div className="flex gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      await updateAdvisorFollowUp(fu.id, { status: 'COMPLETED' })
                      await load()
                    }}
                    className="px-4 py-2 rounded-xl border border-[#00A878] bg-emerald-50/60 text-[#00916E] text-xs font-bold hover:bg-[#00A878] hover:text-white cursor-pointer transition-all"
                  >
                    Mark Completed
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await updateAdvisorFollowUp(fu.id, { status: 'CANCELLED' })
                      await load()
                    }}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-100 cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

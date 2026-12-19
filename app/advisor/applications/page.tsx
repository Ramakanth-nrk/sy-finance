'use client'

import { useSearchParams } from 'next/navigation'
import { Suspense, useCallback, useEffect, useState } from 'react'
import { Loader2, Search } from 'lucide-react'
import {
  ApplicationStatus,
  getAdvisorApplications,
  PaginationMeta,
  StaffApplicationRow,
} from '@/lib/api'
import { useAutoRefresh } from '@/lib/useAutoRefresh'
import AssignedApplications from '@/components/advisor/AssignedApplications'
import CustomSelect from '@/components/ui/CustomSelect'

const ALL_STATUSES: ApplicationStatus[] = [
  'NEW',
  'CONTACT_PENDING',
  'CONTACTED',
  'DOCUMENTS_PENDING',
  'DOCUMENTS_RECEIVED',
  'IN_PROGRESS',
  'SUBMITTED_TO_PARTNER',
  'COMPLETED',
  'REJECTED',
  'CANCELLED',
]

function AdvisorApplicationsManager() {
  const searchParams = useSearchParams()
  const initialSearch = searchParams.get('search') ?? ''

  const [applications, setApplications] = useState<StaffApplicationRow[]>([])
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  })
  const [search, setSearch] = useState(initialSearch)
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setSearch(initialSearch)
    setPage(1)
  }, [initialSearch])

  const loadApplications = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const res = await getAdvisorApplications({
        search: search.trim() || undefined,
        status: status || undefined,
        page,
        limit: 10,
      })
      setApplications(res.applications)
      setPagination(res.pagination)
    } finally {
      if (!silent) setLoading(false)
    }
  }, [search, status, page])

  useEffect(() => {
    void loadApplications(false)
  }, [loadApplications])

  useAutoRefresh(() => loadApplications(true), 5000, !loading)

  return (
    <div className="space-y-6">
      <div className="fintech-card p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="min-w-0 flex-1">
          <span className="text-xs font-bold tracking-[0.14em] uppercase text-[#00916E]">
            MY APPLICATIONS
          </span>
          <h1 className="mt-1.5 text-2xl sm:text-[32px] font-extrabold tracking-tight text-[#14243A]">
            Assigned Customer Enquiries
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600">
            Enquiries assigned to you for manual customer outreach and follow-up.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto shrink-0">
          <div className="relative h-[42px] w-full sm:w-60 lg:w-64">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1)
                setSearch(e.target.value)
              }}
              placeholder="Search ID, name, mobile..."
              className="h-[42px] w-full min-w-0 pl-10 pr-4 rounded-full border border-slate-200 bg-slate-50/70 text-sm text-[#14243A] placeholder:text-slate-500 focus:bg-white focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none transition-all"
            />
          </div>

          <CustomSelect
            size="sm"
            fullWidth={false}
            className="w-full sm:w-48"
            triggerClassName="rounded-full"
            ariaLabel="Filter assigned applications by status"
            value={status}
            onChange={(val) => {
              setPage(1)
              setStatus(val)
            }}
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
          Loading assigned applications...
        </div>
      ) : (
        <AssignedApplications applications={applications} />
      )}

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between text-sm font-medium text-slate-600">
          <span>
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
          </span>
          <div className="flex gap-2.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#14243A] hover:bg-slate-50 disabled:opacity-50 cursor-pointer transition-colors"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#14243A] hover:bg-slate-50 disabled:opacity-50 cursor-pointer transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function AdvisorApplicationsPage() {
  return (
    <Suspense
      fallback={
        <div className="fintech-card p-12 flex items-center justify-center gap-3 text-sm font-medium text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-[#00A878]" />
          Loading assigned applications...
        </div>
      }
    >
      <AdvisorApplicationsManager />
    </Suspense>
  )
}

'use client'

import { useSearchParams } from 'next/navigation'
import { Suspense, useCallback, useEffect, useState } from 'react'
import { ChevronDown, Loader2, Search, SlidersHorizontal, X } from 'lucide-react'
import {
  ApplicationStatus,
  getAdminApplications,
  PaginationMeta,
  StaffApplicationRow,
} from '@/lib/api'
import { useAutoRefresh } from '@/lib/useAutoRefresh'
import ApplicationTable from '@/components/admin/ApplicationTable'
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

function ApplicationsManager() {
  const searchParams = useSearchParams()
  const initialSearch = searchParams.get('search') ?? ''

  const [applications, setApplications] = useState<StaffApplicationRow[]>([])
  const [services, setServices] = useState<Array<{ id: string; name: string }>>([])
  const [advisors, setAdvisors] = useState<Array<{ id: string; fullName: string }>>([])
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  })

  const [search, setSearch] = useState(initialSearch)
  const [status, setStatus] = useState('')
  const [serviceId, setServiceId] = useState('')
  const [advisorId, setAdvisorId] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [filtersOpen, setFiltersOpen] = useState(false)

  const activeFilterCount = [status, serviceId, advisorId, dateFrom, dateTo].filter(Boolean).length

  function clearFilters() {
    setStatus('')
    setServiceId('')
    setAdvisorId('')
    setDateFrom('')
    setDateTo('')
    setPage(1)
  }

  useEffect(() => {
    setSearch(initialSearch)
    setPage(1)
  }, [initialSearch])

  const loadApplications = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const res = await getAdminApplications({
        search: search.trim() || undefined,
        status: status || undefined,
        serviceId: serviceId || undefined,
        advisorId: advisorId || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        page,
        limit: 10,
      })
      setApplications(res.applications)
      setServices(res.filters.services)
      setAdvisors(res.filters.advisors)
      setPagination(res.pagination)
    } finally {
      if (!silent) setLoading(false)
    }
  }, [search, status, serviceId, advisorId, dateFrom, dateTo, page])

  useEffect(() => {
    void loadApplications(false)
  }, [loadApplications])

  useAutoRefresh(() => loadApplications(true), 5000, !loading)

  return (
    <div className="space-y-6">
      <div className="fintech-card p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="min-w-0 flex-1">
          <span className="text-xs font-bold tracking-[0.14em] uppercase text-[#00916E]">
            APPLICATIONS
          </span>
          <h1 className="mt-1.5 text-2xl sm:text-[32px] font-extrabold tracking-tight text-[#14243A]">
            All Customer Enquiries
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600">
            Search and filter enquiries by service, status, advisor, or submission date.
          </p>
        </div>

        <div className="w-full md:w-64 lg:w-72 shrink-0">
          <div className="relative h-[42px] w-full">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1)
                setSearch(e.target.value)
              }}
              placeholder="Search ID, name, mobile..."
              className="h-[42px] w-full pl-10 pr-4 rounded-full border border-slate-200 bg-slate-50/70 text-sm text-[#14243A] placeholder:text-slate-500 focus:bg-white focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none transition-all"
            />
          </div>
        </div>
      </div>

      <div className="fintech-card p-4 sm:p-5">
        {/* Mobile collapsible filter trigger */}
        <div className="flex items-center justify-between gap-3 md:hidden">
          <button
            type="button"
            onClick={() => setFiltersOpen((prev) => !prev)}
            aria-expanded={filtersOpen}
            className="flex-1 min-h-[44px] px-4 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between text-sm font-semibold text-[#14243A] cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <SlidersHorizontal size={16} className="text-[#00916E]" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#00A878] text-white text-xs font-bold">
                  {activeFilterCount}
                </span>
              )}
            </span>
            <ChevronDown
              size={17}
              className={`text-slate-500 transition-transform duration-200 ${
                filtersOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={clearFilters}
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:text-[#14243A] cursor-pointer shrink-0"
            >
              Clear
            </button>
          )}
        </div>

        {/* Filter controls: collapsible on mobile, single row on desktop */}
        <div
          className={`${
            filtersOpen ? 'grid mt-3.5' : 'hidden'
          } md:grid md:mt-0 grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3`}
        >
          <CustomSelect
            size="sm"
            ariaLabel="Filter by status"
            placeholder="All Statuses"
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

          <CustomSelect
            size="sm"
            searchable
            searchPlaceholder="Search services..."
            ariaLabel="Filter by service"
            placeholder="All Services"
            value={serviceId}
            onChange={(val) => {
              setPage(1)
              setServiceId(val)
            }}
            options={[
              { value: '', label: 'All Services' },
              ...services.map((s) => ({
                value: s.id,
                label: s.name,
              })),
            ]}
          />

          <CustomSelect
            size="sm"
            searchable
            searchPlaceholder="Search advisors..."
            ariaLabel="Filter by advisor"
            placeholder="All Advisors"
            value={advisorId}
            onChange={(val) => {
              setPage(1)
              setAdvisorId(val)
            }}
            options={[
              { value: '', label: 'All Advisors' },
              ...advisors.map((a) => ({
                value: a.id,
                label: a.fullName,
              })),
            ]}
          />

          <input
            type="date"
            aria-label="Date from"
            title="From date"
            value={dateFrom}
            onChange={(e) => {
              setPage(1)
              setDateFrom(e.target.value)
            }}
            className="w-full min-w-0 h-[44px] px-2.5 rounded-xl border border-slate-200 bg-white text-[13px] font-medium text-[#14243A] focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none transition-all"
          />

          <div className="flex items-center gap-2 min-w-0">
            <input
              type="date"
              aria-label="Date to"
              title="To date"
              value={dateTo}
              onChange={(e) => {
                setPage(1)
                setDateTo(e.target.value)
              }}
              className="w-full min-w-0 h-[44px] px-2.5 rounded-xl border border-slate-200 bg-white text-[13px] font-medium text-[#14243A] focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none transition-all"
            />
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                title="Clear all filters"
                aria-label="Clear all filters"
                className="hidden md:grid h-[44px] w-[44px] shrink-0 place-items-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-[#14243A] cursor-pointer transition-colors"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="fintech-card p-12 flex items-center justify-center gap-3 text-sm font-medium text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-[#00A878]" />
          Loading applications...
        </div>
      ) : (
        <ApplicationTable applications={applications} />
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

export default function AdminApplicationsPage() {
  return (
    <Suspense
      fallback={
        <div className="fintech-card p-12 flex items-center justify-center gap-3 text-sm font-medium text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-[#00A878]" />
          Loading applications...
        </div>
      }
    >
      <ApplicationsManager />
    </Suspense>
  )
}

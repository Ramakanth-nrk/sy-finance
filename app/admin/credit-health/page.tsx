'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  FileSearch,
  Loader2,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react'
import {
  CreditHealthStatus,
  getAdminCreditHealthRequests,
  PaginationMeta,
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

export default function AdminCreditHealthPage() {
  const [requests, setRequests] = useState<StaffCreditHealthRequest[]>([])
  const [services, setServices] = useState<Array<{ id: string; name: string; price: number }>>([])
  const [stats, setStats] = useState({
    totalRequests: 0,
    newRequests: 0,
    awaitingContact: 0,
    underReview: 0,
    completed: 0,
  })
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  })

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [serviceId, setServiceId] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [filtersOpen, setFiltersOpen] = useState(false)

  const activeFilterCount = [status, serviceId, dateFrom, dateTo].filter(Boolean).length

  const loadRequests = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const res = await getAdminCreditHealthRequests({
        search: search.trim() || undefined,
        status: status || undefined,
        serviceId: serviceId || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        page,
        limit: 10,
      })
      setRequests(res.requests)
      setStats(res.stats)
      setServices(res.filters.services)
      setPagination(res.pagination)
    } finally {
      if (!silent) setLoading(false)
    }
  }, [search, status, serviceId, dateFrom, dateTo, page])

  useEffect(() => {
    void loadRequests(false)
  }, [loadRequests])

  useAutoRefresh(() => loadRequests(true), 5000, !loading)

  function clearFilters() {
    setStatus('')
    setServiceId('')
    setDateFrom('')
    setDateTo('')
    setPage(1)
  }

  const statCards = [
    { label: 'Total Requests', value: stats.totalRequests, icon: ShieldCheck, bg: 'bg-indigo-50 text-[#292D91]' },
    { label: 'New Requests', value: stats.newRequests, icon: Sparkles, bg: 'bg-emerald-50 text-[#00A878]' },
    { label: 'Awaiting Contact', value: stats.awaitingContact, icon: Clock, bg: 'bg-amber-50 text-amber-600' },
    { label: 'Under Review', value: stats.underReview, icon: FileSearch, bg: 'bg-violet-50 text-violet-600' },
    { label: 'Completed', value: stats.completed, icon: CheckCircle2, bg: 'bg-teal-50 text-teal-600' },
  ]

  return (
    <div className="space-y-6">
      <div className="fintech-card p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="min-w-0 flex-1">
          <span className="text-xs font-bold tracking-[0.14em] uppercase text-[#00916E]">
            CREDIT HEALTH
          </span>
          <h1 className="mt-1.5 text-2xl sm:text-[32px] font-extrabold tracking-tight text-[#14243A]">
            Credit Health Requests
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600">
            Manage customer Credit Health assistance requests, advisor assignments, and service fees.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
          <div className="relative h-[42px] w-full sm:w-60">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1)
                setSearch(e.target.value)
              }}
              placeholder="Search CH ref, name, mobile..."
              className="h-[42px] w-full pl-10 pr-4 rounded-full border border-slate-200 bg-slate-50/70 text-sm text-[#14243A] placeholder:text-slate-500 focus:bg-white focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none transition-all"
            />
          </div>
          <Link
            href="/admin/credit-health/services"
            className="inline-flex items-center justify-center gap-2 h-[42px] px-4 rounded-full border border-slate-200 bg-white text-sm font-semibold text-[#14243A] hover:border-[#292D91] hover:bg-slate-50 transition-all shrink-0"
          >
            <Settings size={16} /> Configure Services
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {statCards.map((c) => {
          const Icon = c.icon
          return (
            <div key={c.label} className="fintech-card fintech-card-hover p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-600">{c.label}</p>
                <p className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-[#14243A]">{c.value}</p>
              </div>
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${c.bg}`}>
                <Icon size={20} />
              </span>
            </div>
          )
        })}
      </div>

      {/* Filters */}
      <div className="fintech-card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 md:hidden">
          <button
            type="button"
            onClick={() => setFiltersOpen((prev) => !prev)}
            aria-expanded={filtersOpen}
            className="flex-1 min-h-[42px] px-4 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between text-sm font-semibold text-[#14243A] cursor-pointer"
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
              className={`text-slate-500 transition-transform ${filtersOpen ? 'rotate-180' : ''}`}
            />
          </button>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={clearFilters}
              className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        <div
          className={`${
            filtersOpen ? 'grid mt-3.5' : 'hidden'
          } md:grid md:mt-0 grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3`}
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
              ...ALL_STATUSES.map((s) => ({ value: s, label: s.replaceAll('_', ' ') })),
            ]}
          />

          <CustomSelect
            size="sm"
            searchable={services.length > 5}
            ariaLabel="Filter by Credit Health service"
            placeholder="All Services"
            value={serviceId}
            onChange={(val) => {
              setPage(1)
              setServiceId(val)
            }}
            options={[
              { value: '', label: 'All Services' },
              ...services.map((s) => ({ value: s.id, label: s.name })),
            ]}
          />

          <input
            type="date"
            aria-label="Date from"
            value={dateFrom}
            onChange={(e) => {
              setPage(1)
              setDateFrom(e.target.value)
            }}
            className="w-full min-w-0 h-[42px] px-3 rounded-[12px] border border-[#E2E8F0] bg-white text-sm text-[#172B4D] focus:border-[#00A878] focus:outline-none"
          />

          <div className="flex items-center gap-2 min-w-0">
            <input
              type="date"
              aria-label="Date to"
              value={dateTo}
              onChange={(e) => {
                setPage(1)
                setDateTo(e.target.value)
              }}
              className="w-full min-w-0 h-[42px] px-3 rounded-[12px] border border-[#E2E8F0] bg-white text-sm text-[#172B4D] focus:border-[#00A878] focus:outline-none"
            />
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                aria-label="Clear filters"
                className="hidden md:grid h-[42px] w-[42px] shrink-0 place-items-center rounded-[12px] border border-[#E2E8F0] bg-slate-50 text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="fintech-card p-12 flex items-center justify-center gap-3 text-sm font-medium text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-[#00A878]" />
          Loading Credit Health requests...
        </div>
      ) : requests.length === 0 ? (
        <div className="fintech-card p-12 text-center text-sm font-medium text-slate-600">
          No Credit Health requests found matching the selected criteria.
        </div>
      ) : (
        <div className="fintech-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <th className="py-3.5 px-5">Reference #</th>
                  <th className="py-3.5 px-5">Customer</th>
                  <th className="py-3.5 px-5">Service</th>
                  <th className="py-3.5 px-5">Fee</th>
                  <th className="py-3.5 px-5">Advisor</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5">Submitted</th>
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
                      <td className="py-4 px-5 font-semibold text-[#14243A]">
                        {req.serviceNameSnapshot}
                      </td>
                      <td className="py-4 px-5 font-semibold text-[#14243A] whitespace-nowrap">
                        {formatInr(req.servicePriceSnapshot)}
                      </td>
                      <td className="py-4 px-5 text-[#14243A] font-medium">
                        {req.assignedAdvisor?.fullName || (
                          <span className="text-slate-500 font-normal">Unassigned</span>
                        )}
                      </td>
                      <td className="py-4 px-5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-slate-600 whitespace-nowrap">
                        {formatDate(req.createdAt)}
                      </td>
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <Link
                          href={`/admin/credit-health/${req.id}`}
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-slate-100 text-sm font-semibold text-[#14243A] hover:bg-[#292D91] hover:!text-white transition-all"
                        >
                          Manage →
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
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#14243A] disabled:opacity-50 cursor-pointer"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#14243A] disabled:opacity-50 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

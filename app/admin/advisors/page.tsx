'use client'

import { useCallback, useEffect, useState } from 'react'
import { Loader2, Plus, Search, X } from 'lucide-react'
import {
  AdminAdvisorRow,
  AdminServiceOption,
  createAdminAdvisor,
  getAdminAdvisors,
  getAdminServices,
  PaginationMeta,
  updateAdminAdvisorStatus,
} from '@/lib/api'
import AdvisorForm from '@/components/admin/AdvisorForm'
import AdvisorTable from '@/components/admin/AdvisorTable'
import CustomSelect from '@/components/ui/CustomSelect'

export default function AdminAdvisorsPage() {
  const [advisors, setAdvisors] = useState<AdminAdvisorRow[]>([])
  const [services, setServices] = useState<AdminServiceOption[]>([])
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  })
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)

  const loadAdvisors = useCallback(async () => {
    setLoading(true)
    try {
      const [advRes, svcRes] = await Promise.all([
        getAdminAdvisors({
          search: search.trim() || undefined,
          status: status || undefined,
          page,
          limit: 10,
        }),
        getAdminServices(),
      ])
      setAdvisors(advRes.advisors)
      setPagination(advRes.pagination)
      setServices(svcRes.services)
    } finally {
      setLoading(false)
    }
  }, [search, status, page])

  useEffect(() => {
    void loadAdvisors()
  }, [loadAdvisors])

  async function handleToggleStatus(id: string, nextActive: boolean) {
    setBusyId(id)
    try {
      await updateAdminAdvisorStatus(id, nextActive)
      setAdvisors((prev) =>
        prev.map((a) => (a.id === id ? { ...a, isActive: nextActive } : a)),
      )
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="fintech-card p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold tracking-[0.14em] uppercase text-[#00916E]">
            ADVISOR MANAGEMENT
          </span>
          <h1 className="mt-1.5 text-2xl sm:text-[32px] font-extrabold tracking-tight text-[#14243A]">
            Advisors
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600">
            Create advisor accounts, manage active status, and configure service permissions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="fintech-btn-primary inline-flex items-center justify-center gap-2 min-h-[46px] px-5 rounded-xl text-sm self-start sm:self-center cursor-pointer"
        >
          {showCreate ? <X size={17} /> : <Plus size={17} />}
          {showCreate ? 'Close Form' : 'New Advisor'}
        </button>
      </div>

      {showCreate && (
        <div className="fintech-card p-6 sm:p-7">
          <h2 className="text-lg font-bold text-[#14243A] mb-5">Create Advisor Account</h2>
          <AdvisorForm
            mode="create"
            services={services}
            onCancel={() => setShowCreate(false)}
            onSubmit={async (values) => {
              await createAdminAdvisor(values)
              setShowCreate(false)
              await loadAdvisors()
            }}
          />
        </div>
      )}

      <div className="fintech-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative h-[42px] w-full sm:w-72 min-w-0">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1)
              setSearch(e.target.value)
            }}
            placeholder="Search advisor by name, email, or mobile..."
            className="h-[42px] w-full min-w-0 pl-10 pr-4 rounded-full border border-slate-200 bg-slate-50/70 text-sm text-[#14243A] placeholder:text-slate-500 focus:bg-white focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none transition-all"
          />
        </div>

        <CustomSelect
          size="sm"
          fullWidth={false}
          className="w-full sm:w-44"
          triggerClassName="rounded-full"
          ariaLabel="Filter advisors by status"
          value={status}
          onChange={(val) => {
            setPage(1)
            setStatus(val)
          }}
          options={[
            { value: '', label: 'All Statuses' },
            { value: 'active', label: 'Active' },
            { value: 'inactive', label: 'Inactive' },
          ]}
        />
      </div>

      {loading ? (
        <div className="fintech-card p-12 flex items-center justify-center gap-3 text-sm font-medium text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-[#00A878]" />
          Loading advisors...
        </div>
      ) : (
        <AdvisorTable
          advisors={advisors}
          onToggleStatus={handleToggleStatus}
          busyId={busyId}
        />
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

'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react'
import {
  AdminServiceOption,
  ApiClientError,
  getAdminAdvisorDetail,
  getAdminServices,
  updateAdminAdvisor,
  updateAdminAdvisorServices,
  updateAdminAdvisorStatus,
} from '@/lib/api'
import AdvisorForm from '@/components/admin/AdvisorForm'
import { formatDate, getStatusMeta } from '@/components/customer/statusUtils'

type AdvisorDetail = Awaited<ReturnType<typeof getAdminAdvisorDetail>>['advisor']

export default function AdminAdvisorDetailPage() {
  const params = useParams<{ id: string }>()
  const advisorId = String(params?.id ?? '')

  const [advisor, setAdvisor] = useState<AdvisorDetail | null>(null)
  const [services, setServices] = useState<AdminServiceOption[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const loadData = useCallback(async () => {
    if (!advisorId) return
    try {
      const [advRes, svcRes] = await Promise.all([
        getAdminAdvisorDetail(advisorId),
        getAdminServices(),
      ])
      setAdvisor(advRes.advisor)
      setServices(svcRes.services)
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load advisor.')
    } finally {
      setLoading(false)
    }
  }, [advisorId])

  useEffect(() => {
    void loadData()
  }, [loadData])

  if (loading) {
    return (
      <div className="fintech-card p-12 flex items-center justify-center gap-3 text-sm font-medium text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-[#00A878]" />
        Loading advisor details...
      </div>
    )
  }

  if (error || !advisor) {
    return (
      <div className="space-y-4">
        <Link href="/admin/advisors" className="inline-flex items-center gap-2 text-sm font-semibold text-[#14243A] hover:text-[#00A878]">
          <ArrowLeft size={16} /> Back to Advisors
        </Link>
        <div role="alert" className="fintech-card border-red-200 bg-red-50 p-6 text-sm font-medium text-red-800">
          {error || 'Advisor not found.'}
        </div>
      </div>
    )
  }

  const permittedIds =
    advisor.advisorProfile?.servicePermissions.map((p) => p.service.id) ?? []

  return (
    <div className="space-y-6">
      <Link href="/admin/advisors" className="inline-flex items-center gap-2 text-sm font-semibold text-[#14243A] hover:text-[#00A878]">
        <ArrowLeft size={16} /> Back to Advisors
      </Link>

      {message && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-5 py-3.5 text-sm font-medium text-[#14243A]"
        >
          <CheckCircle2 size={18} className="text-[#00A878]" />
          <span>{message}</span>
        </div>
      )}

      <div className="fintech-card p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold tracking-[0.14em] uppercase text-[#00916E]">ADVISOR PROFILE</span>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-[#14243A]">{advisor.fullName}</h1>
          <p className="text-sm text-slate-600 mt-1">
            {advisor.email} · {advisor.mobile}
          </p>
        </div>

        <button
          type="button"
          onClick={async () => {
            setMessage('')
            await updateAdminAdvisorStatus(advisor.id, !advisor.isActive)
            setMessage(advisor.isActive ? 'Advisor deactivated.' : 'Advisor activated.')
            await loadData()
          }}
          className="min-h-[44px] px-5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#14243A] hover:border-[#292A87] hover:bg-slate-50 self-start sm:self-center cursor-pointer transition-all"
        >
          {advisor.isActive ? 'Deactivate Account' : 'Activate Account'}
        </button>
      </div>

      <div className="fintech-card p-6 sm:p-7">
        <h2 className="text-lg font-bold text-[#14243A] mb-5">
          Edit Details &amp; Service Permissions
        </h2>
        <AdvisorForm
          mode="edit"
          services={services}
          initialValues={{
            fullName: advisor.fullName,
            email: advisor.email ?? '',
            mobile: advisor.mobile,
            employeeCode: advisor.advisorProfile?.employeeCode ?? '',
            designation: advisor.advisorProfile?.designation ?? '',
            department: advisor.advisorProfile?.department ?? '',
            isActive: advisor.isActive,
            serviceIds: permittedIds,
          }}
          onSubmit={async (values) => {
            setMessage('')
            await updateAdminAdvisor(advisor.id, {
              fullName: values.fullName,
              email: values.email,
              mobile: values.mobile,
              password: values.password || undefined,
              employeeCode: values.employeeCode || null,
              designation: values.designation || null,
              department: values.department || null,
            })
            await updateAdminAdvisorServices(advisor.id, values.serviceIds)
            setMessage('Advisor details and service permissions updated.')
            await loadData()
          }}
        />
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#14243A]">
          Assigned Applications ({advisor.advisorAssignments.length})
        </h2>
        {advisor.advisorAssignments.length === 0 ? (
          <div className="fintech-card p-10 text-center text-sm font-medium text-slate-600">
            No applications currently assigned to this advisor.
          </div>
        ) : (
          <div className="fintech-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-bold uppercase tracking-wider text-slate-600">
                    <th className="py-3.5 px-5">Reference ID</th>
                    <th className="py-3.5 px-5">Customer</th>
                    <th className="py-3.5 px-5">Service</th>
                    <th className="py-3.5 px-5">Assigned</th>
                    <th className="py-3.5 px-5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {advisor.advisorAssignments.map((item) => {
                    const meta = getStatusMeta(item.application.currentStatus)
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-5 font-mono font-bold text-[#00916E]">
                          {item.application.referenceId}
                        </td>
                        <td className="py-3.5 px-5 font-semibold text-[#14243A]">
                          {item.application.customer.user.fullName}
                        </td>
                        <td className="py-3.5 px-5 text-[#14243A] font-medium">{item.application.service.name}</td>
                        <td className="py-3.5 px-5 text-slate-600">
                          {formatDate(item.assignedAt)}
                        </td>
                        <td className="py-3.5 px-5">
                          <span className={`inline-flex items-center px-3 py-1 rounded-full border text-xs font-semibold ${meta.badgeClass}`}>
                            {meta.label}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

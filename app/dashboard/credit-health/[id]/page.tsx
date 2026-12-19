'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, CheckCircle2, Clock, Loader2, ShieldCheck } from 'lucide-react'
import {
  ApiClientError,
  CustomerCreditHealthRequest,
  getCustomerCreditHealthRequestDetail,
} from '@/lib/api'
import { useAutoRefresh } from '@/lib/useAutoRefresh'
import { formatDateTime } from '@/components/customer/statusUtils'
import {
  CREDIT_HEALTH_LEGAL_DISCLAIMER,
  formatInr,
  getCreditHealthStatusMeta,
} from '@/components/credit-health/creditHealthUtils'

export default function CustomerCreditHealthDetailPage() {
  const params = useParams<{ id: string }>()
  const requestId = String(params?.id ?? '')

  const [request, setRequest] = useState<CustomerCreditHealthRequest | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadDetail = useCallback(async (silent = false) => {
    if (!requestId) return
    try {
      const res = await getCustomerCreditHealthRequestDetail(requestId)
      setRequest(res.request)
      if (!silent) setError('')
    } catch (err) {
      if (!silent) {
        setError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to load Credit Health request details.',
        )
      }
    } finally {
      if (!silent) setLoading(false)
    }
  }, [requestId])

  useEffect(() => {
    void loadDetail(false)
  }, [loadDetail])

  useAutoRefresh(() => loadDetail(true), 5000, !loading && Boolean(requestId))

  if (loading) {
    return (
      <div className="fintech-card p-10 flex items-center justify-center gap-2 text-sm text-[#64748B]">
        <Loader2 className="h-4 w-4 animate-spin text-[#00A878]" />
        Loading Credit Health request...
      </div>
    )
  }

  if (error || !request) {
    return (
      <div className="space-y-4">
        <Link
          href="/dashboard/credit-health"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#292D91] hover:text-[#00A878]"
        >
          <ArrowLeft size={15} /> Back to Credit Health
        </Link>
        <div
          role="alert"
          className="fintech-card border-red-200 bg-red-50 p-6 text-sm font-medium text-red-800"
        >
          {error || 'Credit Health request not found.'}
        </div>
      </div>
    )
  }

  const meta = getCreditHealthStatusMeta(request.status)
  const timeline = Array.isArray(request.statusTimeline) ? request.statusTimeline : []

  return (
    <div className="space-y-6 animate-fade-up">
      <Link
        href="/dashboard/credit-health"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#292D91] hover:text-[#00A878]"
      >
        <ArrowLeft size={15} /> Back to Credit Health
      </Link>

      <div className="fintech-card p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-block font-mono text-xs font-bold text-[#00A878] bg-[#00A878]/10 px-2.5 py-0.5 rounded-full">
            {request.referenceNumber}
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#172F55] m-0">
            {request.serviceNameSnapshot}
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-[#64748B] m-0">
            Submitted {formatDateTime(request.createdAt)} · Consultation Fee:{' '}
            <strong className="text-[#172F55]">{formatInr(request.servicePriceSnapshot)}</strong>
          </p>
        </div>

        <span
          className={`inline-flex items-center px-3.5 py-1.5 rounded-full text-xs font-semibold border self-start sm:self-center ${meta.badgeClass}`}
        >
          {meta.label}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-6">
        <div className="space-y-6">
          {request.advisorResponse && (
            <section className="fintech-card p-6 border-emerald-200 bg-emerald-50/40 space-y-2.5">
              <div className="flex items-center gap-2 text-[#00A878]">
                <CheckCircle2 size={18} />
                <h2 className="text-base font-extrabold text-[#172F55] m-0">
                  Advisor Guidance &amp; Update
                </h2>
              </div>
              <p className="text-sm text-[#172B4D] leading-relaxed whitespace-pre-line m-0">
                {request.advisorResponse}
              </p>
            </section>
          )}

          <section className="fintech-card p-6 space-y-4">
            <h2 className="text-base font-extrabold text-[#172F55] m-0">
              Status Timeline
            </h2>
            {timeline.length === 0 ? (
              <p className="text-sm text-[#64748B]">No timeline updates yet.</p>
            ) : (
              <ol className="space-y-4">
                {timeline.map((entry, idx) => {
                  const entryMeta = getCreditHealthStatusMeta(entry.status)
                  return (
                    <li key={`${entry.changedAt}-${idx}`} className="flex items-start gap-3">
                      <span className="mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#00A878]/12 text-[#00A878]">
                        <Clock size={13} />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-[#172F55] m-0">{entryMeta.label}</p>
                        {entry.note && (
                          <p className="text-sm text-[#475569] mt-0.5 m-0">{entry.note}</p>
                        )}
                        <p className="text-xs font-mono text-[#64748B] mt-1 m-0">
                          {formatDateTime(entry.changedAt)}
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <section className="fintech-card p-6 space-y-3 text-sm">
            <div className="flex items-center gap-2">
              <ShieldCheck size={18} className="text-[#00A878]" />
              <h2 className="text-base font-extrabold text-[#172F55] m-0">Request Summary</h2>
            </div>
            <p className="text-[#475569] m-0">
              Contact Method:{' '}
              <strong className="text-[#172F55]">{request.preferredContactMethod}</strong>
            </p>
            <p className="text-[#475569] m-0">
              Preferred Time:{' '}
              <strong className="text-[#172F55]">{request.preferredContactTime || 'Anytime'}</strong>
            </p>
            {request.assignedAdvisor && (
              <p className="text-[#475569] m-0">
                Assigned Advisor:{' '}
                <strong className="text-[#172F55]">{request.assignedAdvisor.fullName}</strong>
              </p>
            )}
            <div className="pt-2 border-t border-[#E2E8F0]">
              <p className="text-xs font-semibold text-[#64748B] mb-1">Your Concern</p>
              <p className="text-sm text-[#172F55] leading-relaxed m-0">
                {request.customerDescription}
              </p>
            </div>
          </section>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white/80 p-5 text-xs text-[#64748B] leading-relaxed">
            {CREDIT_HEALTH_LEGAL_DISCLAIMER}
          </div>
        </aside>
      </div>
    </div>
  )
}

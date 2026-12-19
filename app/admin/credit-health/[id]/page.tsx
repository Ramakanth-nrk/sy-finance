'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { FormEvent, useCallback, useEffect, useState } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  MessageSquarePlus,
  ShieldCheck,
  UserCheck,
} from 'lucide-react'
import {
  addAdminCreditHealthNote,
  ApiClientError,
  assignAdminCreditHealthAdvisor,
  CreditHealthStatus,
  getAdminAdvisors,
  getAdminCreditHealthRequestDetail,
  StaffCreditHealthRequest,
  updateAdminCreditHealthStatus,
} from '@/lib/api'
import { formatDateTime } from '@/components/customer/statusUtils'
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

function buildWhatsAppUrl(mobile: string, referenceNumber: string, serviceName: string): string {
  const digits = mobile.replace(/\D/g, '')
  const phone = digits.length === 10 ? `91${digits}` : digits
  const message = `Hello, regarding your Credit Health request (${referenceNumber} - ${serviceName}) with SY Financial Services.`
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
}

export default function AdminCreditHealthDetailPage() {
  const params = useParams<{ id: string }>()
  const requestId = String(params?.id ?? '')

  const [request, setRequest] = useState<StaffCreditHealthRequest | null>(null)
  const [advisors, setAdvisors] = useState<Array<{ id: string; fullName: string; isActive: boolean }>>([])
  const [auditLogs, setAuditLogs] = useState<
    Array<{
      id: string
      action: string
      createdAt: string
      actor: { fullName: string; role: string } | null
    }>
  >([])

  const [selectedAdvisorId, setSelectedAdvisorId] = useState('')
  const [nextStatus, setNextStatus] = useState<CreditHealthStatus>('NEW')
  const [customerNote, setCustomerNote] = useState('')
  const [internalNote, setInternalNote] = useState('')

  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  const loadData = useCallback(async () => {
    if (!requestId) return
    try {
      const [detailRes, advRes] = await Promise.all([
        getAdminCreditHealthRequestDetail(requestId),
        getAdminAdvisors({ limit: 50 }),
      ])
      setRequest(detailRes.request)
      setAuditLogs(detailRes.auditLogs)
      setSelectedAdvisorId(detailRes.request.assignedAdvisorId ?? '')
      setNextStatus(detailRes.request.status)
      setAdvisors(advRes.advisors)
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to load Credit Health request.',
      )
    } finally {
      setLoading(false)
    }
  }, [requestId])

  useEffect(() => {
    void loadData()
  }, [loadData])

  async function handleAssign(e: FormEvent) {
    e.preventDefault()
    if (!request) return
    setBusy('assign')
    setFeedback('')
    setError('')
    try {
      await assignAdminCreditHealthAdvisor(request.id, selectedAdvisorId || null)
      setFeedback('Advisor assignment updated.')
      await loadData()
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to update assignment.')
    } finally {
      setBusy(null)
    }
  }

  async function handleStatus(e: FormEvent) {
    e.preventDefault()
    if (!request) return
    setBusy('status')
    setFeedback('')
    setError('')
    try {
      await updateAdminCreditHealthStatus(request.id, {
        status: nextStatus,
        customerNote: customerNote.trim() || null,
      })
      setCustomerNote('')
      setFeedback('Credit Health status updated.')
      await loadData()
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to update status.')
    } finally {
      setBusy(null)
    }
  }

  async function handleAddNote(e: FormEvent) {
    e.preventDefault()
    if (!request || !internalNote.trim()) return
    setBusy('note')
    setFeedback('')
    setError('')
    try {
      await addAdminCreditHealthNote(request.id, internalNote.trim())
      setInternalNote('')
      setFeedback('Internal note added.')
      await loadData()
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to add note.')
    } finally {
      setBusy(null)
    }
  }

  if (loading) {
    return (
      <div className="fintech-card p-12 flex items-center justify-center gap-3 text-sm text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-[#00A878]" />
        Loading Credit Health request...
      </div>
    )
  }

  if (!request) {
    return (
      <div className="space-y-4">
        <Link
          href="/admin/credit-health"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#14243A] hover:text-[#00A878]"
        >
          <ArrowLeft size={16} /> Back to Credit Health
        </Link>
        <div role="alert" className="fintech-card border-red-200 bg-red-50 p-6 text-sm text-red-800">
          {error || 'Credit Health request not found.'}
        </div>
      </div>
    )
  }

  const meta = getCreditHealthStatusMeta(request.status)
  const whatsappUrl = buildWhatsAppUrl(
    request.mobile,
    request.referenceNumber,
    request.serviceNameSnapshot,
  )

  return (
    <div className="space-y-6">
      <Link
        href="/admin/credit-health"
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#14243A] hover:text-[#00A878]"
      >
        <ArrowLeft size={16} /> Back to Credit Health
      </Link>

      {feedback && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-5 py-3.5 text-sm font-medium text-[#14243A]"
        >
          <CheckCircle2 size={18} className="text-[#00A878] shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-5 py-3.5 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="fintech-card p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="font-mono text-sm font-bold text-[#00916E]">
            {request.referenceNumber}
          </span>
          <h1 className="mt-1.5 text-2xl sm:text-[32px] font-extrabold tracking-tight text-[#14243A]">
            {request.serviceNameSnapshot}
          </h1>
          <p className="mt-1.5 text-sm text-slate-700">
            Consultation Fee: <strong className="text-[#14243A]">{formatInr(request.servicePriceSnapshot)}</strong> · Submitted{' '}
            {formatDateTime(request.createdAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#15803D] hover:bg-[#166534] !text-white text-xs font-bold shadow-sm transition-all"
          >
            WhatsApp
          </a>
          <span className={`inline-flex items-center px-4 py-1.5 rounded-full text-xs font-bold border ${meta.badgeClass}`}>
            {meta.label}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-6">
        <div className="space-y-6">
          <section className="fintech-card p-6 sm:p-7 grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
            <div>
              <h2 className="text-base font-bold text-[#14243A] mb-2.5">Customer Details</h2>
              <p className="font-bold text-[#14243A] text-base">{request.fullName}</p>
              <p className="font-mono text-slate-700 mt-1">{request.mobile}</p>
              <p className="text-slate-700 mt-1">{request.email || 'No email'}</p>
              <p className="text-slate-700 mt-1">
                Contact: <strong className="text-[#14243A]">{request.preferredContactMethod}</strong> ·{' '}
                {request.preferredContactTime || 'Anytime'}
              </p>
            </div>
            <div>
              <h2 className="text-base font-bold text-[#14243A] mb-2.5">Customer Concern</h2>
              <p className="text-slate-700 leading-relaxed">{request.customerDescription}</p>
            </div>
          </section>

          {request.advisorResponse && (
            <section className="fintech-card p-6 sm:p-7 space-y-2 border-emerald-200 bg-emerald-50/40">
              <h2 className="text-lg font-bold text-[#14243A]">Customer-Visible Advisor Response</h2>
              <p className="text-sm text-[#14243A] whitespace-pre-line leading-relaxed">
                {request.advisorResponse}
              </p>
            </section>
          )}

          <section className="fintech-card p-6 sm:p-7 space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquarePlus size={19} className="text-[#00A878]" />
              <h2 className="text-lg font-bold text-[#14243A]">Internal Staff Notes</h2>
            </div>

            <form onSubmit={handleAddNote} className="space-y-3">
              <textarea
                rows={3}
                required
                value={internalNote}
                onChange={(e) => setInternalNote(e.target.value)}
                placeholder="Add private staff-only note (never visible to customers)..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#14243A] focus:border-[#00A878] focus:outline-none"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busy === 'note'}
                  className="min-h-[44px] px-5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#14243A] hover:bg-slate-50 cursor-pointer"
                >
                  Add Internal Note
                </button>
              </div>
            </form>

            {request.internalNotes && (
              <pre className="whitespace-pre-wrap rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-700 font-sans leading-relaxed">
                {request.internalNotes}
              </pre>
            )}
          </section>

          <section className="fintech-card p-6 sm:p-7 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck size={19} className="text-[#00A878]" />
              <h2 className="text-lg font-bold text-[#14243A]">Audit History</h2>
            </div>
            {auditLogs.length === 0 ? (
              <p className="text-sm text-slate-600">No audit entries yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {auditLogs.map((log) => (
                  <li key={log.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-mono font-bold text-[#14243A] text-xs">{log.action}</p>
                      <p className="text-xs text-slate-600">
                        {log.actor ? `${log.actor.fullName} (${log.actor.role})` : 'System'}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-slate-600 shrink-0">
                      {formatDateTime(log.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <section className="fintech-card p-6 sm:p-7 space-y-4">
            <div className="flex items-center gap-2">
              <UserCheck size={19} className="text-[#00A878]" />
              <h2 className="text-lg font-bold text-[#14243A]">Assign Advisor</h2>
            </div>
            <form onSubmit={handleAssign} className="space-y-3.5">
              <CustomSelect
                searchable
                searchPlaceholder="Search advisors..."
                ariaLabel="Assign advisor"
                placeholder="Unassigned"
                value={selectedAdvisorId}
                onChange={setSelectedAdvisorId}
                options={[
                  { value: '', label: 'Unassigned' },
                  ...advisors
                    .filter((a) => a.isActive)
                    .map((a) => ({ value: a.id, label: a.fullName })),
                ]}
              />
              <button
                type="submit"
                disabled={busy === 'assign'}
                className="fintech-btn-primary w-full min-h-[44px] rounded-xl text-sm cursor-pointer disabled:opacity-60"
              >
                {busy === 'assign' ? 'Saving...' : 'Update Assignment'}
              </button>
            </form>
          </section>

          <section className="fintech-card p-6 sm:p-7 space-y-4">
            <h2 className="text-lg font-bold text-[#14243A]">Update Status</h2>
            <form onSubmit={handleStatus} className="space-y-3.5">
              <CustomSelect
                ariaLabel="Request status"
                value={nextStatus}
                onChange={(val) => setNextStatus(val as CreditHealthStatus)}
                options={ALL_STATUSES.map((s) => ({
                  value: s,
                  label: s.replaceAll('_', ' '),
                }))}
              />
              <input
                type="text"
                maxLength={500}
                value={customerNote}
                onChange={(e) => setCustomerNote(e.target.value)}
                placeholder="Customer-visible status note (optional)"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-[#14243A] focus:border-[#00A878] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy === 'status'}
                className="fintech-btn-primary w-full min-h-[44px] rounded-xl text-sm cursor-pointer disabled:opacity-60"
              >
                {busy === 'status' ? 'Updating...' : 'Save Status'}
              </button>
            </form>
          </section>
        </aside>
      </div>
    </div>
  )
}

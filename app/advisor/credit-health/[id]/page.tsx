'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { FormEvent, useCallback, useEffect, useState } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  MessageSquarePlus,
  Send,
} from 'lucide-react'
import {
  addAdvisorCreditHealthNote,
  ApiClientError,
  CreditHealthStatus,
  getAdvisorCreditHealthRequestDetail,
  StaffCreditHealthRequest,
  updateAdvisorCreditHealthResponse,
  updateAdvisorCreditHealthStatus,
} from '@/lib/api'
import { formatDateTime } from '@/components/customer/statusUtils'
import CustomSelect from '@/components/ui/CustomSelect'
import { formatInr, getCreditHealthStatusMeta } from '@/components/credit-health/creditHealthUtils'

const ADVISOR_STATUSES: CreditHealthStatus[] = [
  'CONTACT_PENDING',
  'CONTACTED',
  'UNDER_REVIEW',
  'GUIDANCE_PROVIDED',
  'COMPLETED',
]

function buildWhatsAppUrl(mobile: string, referenceNumber: string, serviceName: string): string {
  const digits = mobile.replace(/\D/g, '')
  const phone = digits.length === 10 ? `91${digits}` : digits
  const message = `Hello, regarding your Credit Health request (${referenceNumber} - ${serviceName}) with SY Financial Services, could we connect briefly?`
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
}

export default function AdvisorCreditHealthDetailPage() {
  const params = useParams<{ id: string }>()
  const requestId = String(params?.id ?? '')

  const [request, setRequest] = useState<StaffCreditHealthRequest | null>(null)
  const [nextStatus, setNextStatus] = useState<CreditHealthStatus>('CONTACT_PENDING')
  const [customerNote, setCustomerNote] = useState('')
  const [advisorResponse, setAdvisorResponse] = useState('')
  const [markGuidanceProvided, setMarkGuidanceProvided] = useState(true)
  const [internalNote, setInternalNote] = useState('')

  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  const loadData = useCallback(async () => {
    if (!requestId) return
    try {
      const res = await getAdvisorCreditHealthRequestDetail(requestId)
      setRequest(res.request)
      setNextStatus(
        ADVISOR_STATUSES.includes(res.request.status)
          ? res.request.status
          : 'CONTACT_PENDING',
      )
      setAdvisorResponse(res.request.advisorResponse ?? '')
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

  async function handleResponseSubmit(e: FormEvent) {
    e.preventDefault()
    if (!request || !advisorResponse.trim()) return
    setBusy('response')
    setFeedback('')
    setError('')
    try {
      await updateAdvisorCreditHealthResponse(request.id, {
        advisorResponse: advisorResponse.trim(),
        markGuidanceProvided,
      })
      setFeedback('Customer-visible guidance saved and customer notified.')
      await loadData()
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to save guidance.')
    } finally {
      setBusy(null)
    }
  }

  async function handleStatusSubmit(e: FormEvent) {
    e.preventDefault()
    if (!request) return
    setBusy('status')
    setFeedback('')
    setError('')
    try {
      await updateAdvisorCreditHealthStatus(request.id, {
        status: nextStatus,
        customerNote: customerNote.trim() || null,
      })
      setCustomerNote('')
      setFeedback('Status updated.')
      await loadData()
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to update status.')
    } finally {
      setBusy(null)
    }
  }

  async function handleNoteSubmit(e: FormEvent) {
    e.preventDefault()
    if (!request || !internalNote.trim()) return
    setBusy('note')
    setFeedback('')
    setError('')
    try {
      await addAdvisorCreditHealthNote(request.id, internalNote.trim())
      setInternalNote('')
      setFeedback('Private internal note added.')
      await loadData()
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to add internal note.')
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
          href="/advisor/credit-health"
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
        href="/advisor/credit-health"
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

          <section className="fintech-card p-6 sm:p-7 space-y-4">
            <div className="flex items-center gap-2">
              <Send size={18} className="text-[#00A878]" />
              <h2 className="text-lg font-bold text-[#14243A]">
                Customer-Visible Guidance
              </h2>
            </div>
            <p className="text-xs text-slate-600">
              This response is visible to the customer on their Credit Health portal. Never include private internal notes here.
            </p>
            <form onSubmit={handleResponseSubmit} className="space-y-3.5">
              <textarea
                rows={4}
                required
                minLength={5}
                maxLength={3000}
                value={advisorResponse}
                onChange={(e) => setAdvisorResponse(e.target.value)}
                placeholder="Write clear, helpful guidance for the customer..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#14243A] focus:border-[#00A878] focus:outline-none"
              />
              <label className="flex items-center gap-2.5 text-sm font-medium text-[#14243A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={markGuidanceProvided}
                  onChange={(e) => setMarkGuidanceProvided(e.target.checked)}
                  className="h-4 w-4 accent-[#00A878] rounded"
                />
                <span>Mark status as Guidance Provided</span>
              </label>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busy === 'response'}
                  className="fintech-btn-primary inline-flex items-center gap-2 min-h-[44px] px-6 rounded-xl text-sm cursor-pointer disabled:opacity-60"
                >
                  {busy === 'response' ? 'Saving...' : 'Save & Notify Customer'}
                </button>
              </div>
            </form>
          </section>

          <section className="fintech-card p-6 sm:p-7 space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquarePlus size={18} className="text-[#00A878]" />
              <h2 className="text-lg font-bold text-[#14243A]">
                Private Internal Notes (Staff Only)
              </h2>
            </div>
            <form onSubmit={handleNoteSubmit} className="space-y-3">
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
        </div>

        <aside className="space-y-6">
          <section className="fintech-card p-6 sm:p-7 space-y-4">
            <h2 className="text-lg font-bold text-[#14243A]">Update Status</h2>
            <form onSubmit={handleStatusSubmit} className="space-y-3.5">
              <CustomSelect
                ariaLabel="Request status"
                value={nextStatus}
                onChange={(val) => setNextStatus(val as CreditHealthStatus)}
                options={ADVISOR_STATUSES.map((s) => ({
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

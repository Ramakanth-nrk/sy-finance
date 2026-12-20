'use client'

import Link from 'next/link'
import { FormEvent, useState } from 'react'
import {
  CalendarClock,
  Check,
  CheckCircle2,
  MessageSquarePlus,
  PhoneCall,
  UserCheck,
} from 'lucide-react'
import BrandLoader from '@/components/ui/BrandLoader'
import {
  ApiClientError,
  ApplicationStatus,
  CallOutcome,
  FollowUpStatus,
  StaffApplicationDetail,
} from '@/lib/api'
import { formatDateTime, getStatusMeta } from '@/components/customer/statusUtils'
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

const CALL_OUTCOMES: CallOutcome[] = [
  'CALL_CONNECTED',
  'NO_ANSWER',
  'BUSY',
  'CUSTOMER_REQUESTED_CALLBACK',
  'CUSTOMER_INTERESTED',
  'CUSTOMER_NOT_INTERESTED',
  'WRONG_NUMBER',
]

interface AdvisorOption {
  id: string
  fullName: string
  isActive: boolean
}

function WhatsAppIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.82 14.08c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.26-4.79-4.18-4.94-4.37-.14-.19-1.18-1.57-1.18-3 0-1.43.75-2.13 1.02-2.42.27-.29.59-.36.79-.36.2 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.83 2.02.9 2.17.07.15.12.33.02.52-.1.19-.15.31-.3.48-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.29.76 1.26 1.64 2.04 1.13 1 2.08 1.31 2.38 1.46.3.15.47.12.64-.07.17-.19.74-.86.94-1.16.2-.29.39-.24.66-.14.27.1 1.72.81 2.01.96.3.15.49.22.56.34.08.12.08.7-.16 1.38z" />
    </svg>
  )
}

function buildWhatsAppUrl(mobile: string, referenceId: string, serviceName: string): string {
  const digits = mobile.replace(/\D/g, '')
  const phone = digits.length === 10 ? `91${digits}` : digits
  const message = `Hello, regarding your ${serviceName} enquiry (${referenceId}) with SY Financial Services, could you please share a few additional details?`
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
}

interface ApplicationDetailViewProps {
  role: 'SUPER_ADMIN' | 'ADVISOR'
  backHref: string
  application: StaffApplicationDetail
  advisors?: AdvisorOption[]
  onAssign?: (advisorId: string | null) => Promise<void>
  onUpdateStatus: (payload: { status: ApplicationStatus; remarks?: string }) => Promise<void>
  onUpdateExternalCollection: (payload: {
    documentsCollectedExternally: boolean
    externalCollectionDate?: string | null
    externalCollectionNotes?: string | null
  }) => Promise<void>
  onAddNote: (content: string) => Promise<void>
  onCreateFollowUp: (payload: {
    scheduledAt: string
    callDateTime?: string | null
    callOutcome?: CallOutcome | null
    callSummary?: string | null
    nextSteps?: string | null
    status?: FollowUpStatus
  }) => Promise<void>
  onUpdateFollowUp: (
    followUpId: string,
    payload: { status: FollowUpStatus },
  ) => Promise<void>
}

export default function ApplicationDetailView({
  role,
  backHref,
  application,
  advisors = [],
  onAssign,
  onUpdateStatus,
  onUpdateExternalCollection,
  onAddNote,
  onCreateFollowUp,
  onUpdateFollowUp,
}: ApplicationDetailViewProps) {
  const activeAssignment = application.assignments.find((a) => a.isActive)
  const [selectedAdvisorId, setSelectedAdvisorId] = useState(activeAssignment?.advisor.id ?? '')
  const [nextStatus, setNextStatus] = useState<ApplicationStatus>(application.currentStatus)
  const [statusRemarks, setStatusRemarks] = useState('')

  const [collectedExternally, setCollectedExternally] = useState(
    application.documentsCollectedExternally,
  )
  const [collectionDate, setCollectionDate] = useState(
    application.externalCollectionDate
      ? application.externalCollectionDate.slice(0, 10)
      : '',
  )
  const [collectionNotes, setCollectionNotes] = useState(
    application.externalCollectionNotes ?? '',
  )

  const [noteContent, setNoteContent] = useState('')

  const [scheduledAt, setScheduledAt] = useState('')
  const [callDateTime, setCallDateTime] = useState('')
  const [callOutcome, setCallOutcome] = useState<CallOutcome | ''>('')
  const [callSummary, setCallSummary] = useState('')
  const [nextSteps, setNextSteps] = useState('')

  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  const statusMeta = getStatusMeta(application.currentStatus)
  const checklist = Array.isArray(application.checklistSnapshot)
    ? application.checklistSnapshot
    : application.checklistSnapshot?.items ?? []
  const whatsappUrl = application.customer.user.mobile
    ? buildWhatsAppUrl(
        application.customer.user.mobile,
        application.referenceId,
        application.service.name,
      )
    : null

  async function runAction(key: string, fn: () => Promise<void>, okMessage: string) {
    setError('')
    setFeedback('')
    setBusy(key)
    try {
      await fn()
      setFeedback(okMessage)
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Action failed. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  function handleAssignSubmit(e: FormEvent) {
    e.preventDefault()
    if (!onAssign) return
    void runAction(
      'assign',
      () => onAssign(selectedAdvisorId || null),
      selectedAdvisorId ? 'Advisor assigned successfully.' : 'Advisor assignment removed.',
    )
  }

  function handleStatusSubmit(e: FormEvent) {
    e.preventDefault()
    void runAction(
      'status',
      async () => {
        await onUpdateStatus({ status: nextStatus, remarks: statusRemarks.trim() || undefined })
        setStatusRemarks('')
      },
      'Application status updated.',
    )
  }

  function handleExternalCollectionSubmit(e: FormEvent) {
    e.preventDefault()
    void runAction(
      'external',
      () =>
        onUpdateExternalCollection({
          documentsCollectedExternally: collectedExternally,
          externalCollectionDate: collectionDate
            ? new Date(`${collectionDate}T12:00:00Z`).toISOString()
            : null,
          externalCollectionNotes: collectionNotes.trim() || null,
        }),
      'External document collection tracking updated.',
    )
  }

  function handleNoteSubmit(e: FormEvent) {
    e.preventDefault()
    if (!noteContent.trim()) return
    void runAction(
      'note',
      async () => {
        await onAddNote(noteContent.trim())
        setNoteContent('')
      },
      'Internal note added.',
    )
  }

  function handleFollowUpSubmit(e: FormEvent) {
    e.preventDefault()
    if (!scheduledAt) return
    void runAction(
      'followup',
      async () => {
        await onCreateFollowUp({
          scheduledAt: new Date(scheduledAt).toISOString(),
          callDateTime: callDateTime ? new Date(callDateTime).toISOString() : null,
          callOutcome: callOutcome || null,
          callSummary: callSummary.trim() || null,
          nextSteps: nextSteps.trim() || null,
          status: 'PENDING',
        })
        setScheduledAt('')
        setCallDateTime('')
        setCallOutcome('')
        setCallSummary('')
        setNextSteps('')
      },
      'Call / follow-up recorded.',
    )
  }

  return (
    <div className="space-y-6">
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
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-5 py-3.5 text-sm font-medium text-red-800"
        >
          {error}
        </div>
      )}

      {/* Header */}
      <div className="fintech-card p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="font-mono text-sm font-bold text-[#00916E]">
            {application.referenceId}
          </span>
          <h1 className="mt-1.5 text-2xl sm:text-[32px] font-extrabold tracking-tight text-[#14243A]">
            {application.service.name}
          </h1>
          <p className="mt-1.5 text-sm text-slate-700">
            {application.service.category.name} · Submitted {formatDateTime(application.createdAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start sm:self-center shrink-0">
          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Request details via WhatsApp"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#15803D] hover:bg-[#166534] !text-white text-xs font-bold shadow-sm transition-all"
            >
              <WhatsAppIcon size={16} />
              <span>WhatsApp</span>
            </a>
          )}
          <span
            className={`inline-flex items-center px-4 py-1.5 rounded-full text-xs font-bold border ${statusMeta.badgeClass}`}
          >
            {statusMeta.label}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-6">
        {/* Left column */}
        <div className="space-y-6">
          {/* Customer & Application Info */}
          <section className="fintech-card p-6 sm:p-7 grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
            <div>
              <h2 className="text-base font-bold text-[#14243A] mb-2.5">Customer Details</h2>
              <p className="font-bold text-[#14243A] text-base">{application.customer.user.fullName}</p>
              <p className="font-mono text-slate-700 mt-1">{application.customer.user.mobile}</p>
              <p className="text-slate-700 mt-1">{application.customer.user.email || 'No email'}</p>
              <p className="text-slate-700 mt-1">
                City:{' '}
                <strong className="text-[#14243A]">
                  {application.customer.city || String(application.submittedFormData?.city ?? '—')}
                </strong>
              </p>
              {whatsappUrl && (
                <div className="mt-3.5">
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Chat on WhatsApp"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#15803D] hover:bg-[#166534] !text-white text-xs font-bold shadow-sm transition-all"
                  >
                    <WhatsAppIcon size={16} />
                    <span>Chat on WhatsApp</span>
                  </a>
                </div>
              )}
            </div>
            <div>
              <h2 className="text-base font-bold text-[#14243A] mb-2.5">Enquiry Details</h2>
              <p className="text-slate-700">
                Preferred Time:{' '}
                <strong className="text-[#14243A]">
                  {application.preferredContactTime || 'Anytime'}
                </strong>
              </p>
              <p className="text-slate-700 mt-1.5">
                Message:{' '}
                <span className="text-[#14243A] font-medium">
                  {application.additionalMessage || 'No additional message'}
                </span>
              </p>
            </div>
          </section>

          {/* Informational Checklist */}
          <section className="fintech-card p-6 sm:p-7 space-y-4">
            <h2 className="text-lg font-bold text-[#14243A]">
              Indicative Document Checklist (Informational Only)
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              Document requirements are indicative and may vary depending on the financial institution and service. Actual documents are collected manually outside the platform.
            </p>
            {checklist.length > 0 && (
              <ul className="divide-y divide-slate-100 border-t border-b border-slate-100">
                {checklist.map((item, idx) => (
                  <li
                    key={`${item.documentName}-${idx}`}
                    className="py-3 flex items-center gap-3 text-sm font-medium text-[#14243A]"
                  >
                    <Check size={16} className="text-[#00A878] shrink-0" />
                    <span>{item.documentName}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Call & Follow-up Logger */}
          <section className="fintech-card p-6 sm:p-7 space-y-5">
            <div className="flex items-center gap-2.5">
              <PhoneCall size={19} className="text-[#00A878]" />
              <h2 className="text-lg font-bold text-[#14243A]">
                Record Call &amp; Schedule Follow-up
              </h2>
            </div>

            <form onSubmit={handleFollowUpSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <label className="block">
                <span className="block font-semibold text-[#14243A] mb-1.5">Next Follow-up *</span>
                <input
                  type="datetime-local"
                  required
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm text-[#14243A] focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none transition-all"
                />
              </label>

              <label className="block">
                <span className="block font-semibold text-[#14243A] mb-1.5">Call Date &amp; Time</span>
                <input
                  type="datetime-local"
                  value={callDateTime}
                  onChange={(e) => setCallDateTime(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm text-[#14243A] focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none transition-all"
                />
              </label>

              <div className="block">
                <CustomSelect
                  label="Call Outcome"
                  clearable
                  placeholder="Select outcome"
                  value={callOutcome}
                  onChange={(val) => setCallOutcome(val as CallOutcome | '')}
                  options={CALL_OUTCOMES.map((o) => ({
                    value: o,
                    label: o.replaceAll('_', ' '),
                  }))}
                />
              </div>

              <label className="block">
                <span className="block font-semibold text-[#14243A] mb-1.5">Next Steps</span>
                <input
                  type="text"
                  maxLength={500}
                  value={nextSteps}
                  onChange={(e) => setNextSteps(e.target.value)}
                  placeholder="e.g. Call back at 5 PM"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm text-[#14243A] placeholder:text-slate-500 focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none transition-all"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="block font-semibold text-[#14243A] mb-1.5">Call Summary</span>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={callSummary}
                  onChange={(e) => setCallSummary(e.target.value)}
                  placeholder="Brief summary of conversation"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#14243A] placeholder:text-slate-500 focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none transition-all"
                />
              </label>

              <div className="sm:col-span-2 flex justify-end">
                <button
                  type="submit"
                  disabled={busy === 'followup'}
                  className="fintech-btn-primary inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-xl text-sm cursor-pointer disabled:opacity-60"
                >
                  {busy === 'followup' ? (
                    <BrandLoader variant="inline" inverted message="Saving Follow-up..." />
                  ) : (
                    'Save Follow-up'
                  )}
                </button>
              </div>
            </form>

            {application.followUps.length > 0 && (
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <h3 className="text-sm font-bold text-[#14243A]">Follow-up History</h3>
                <ul className="divide-y divide-slate-100 text-sm">
                  {application.followUps.map((fu) => (
                    <li
                      key={fu.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-bold text-[#14243A]">
                          {formatDateTime(fu.scheduledAt)} · {fu.status}
                          {fu.callOutcome ? ` (${fu.callOutcome.replaceAll('_', ' ')})` : ''}
                        </p>
                        {fu.callSummary && <p className="text-slate-700 mt-0.5">{fu.callSummary}</p>}
                        {fu.nextSteps && <p className="text-[#14243A] font-medium mt-0.5">Next: {fu.nextSteps}</p>}
                      </div>
                      {(fu.status === 'PENDING' || fu.status === 'SCHEDULED') && (
                        <div className="flex gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={busy === `fu-${fu.id}`}
                            onClick={() =>
                              void runAction(
                                `fu-${fu.id}`,
                                () => onUpdateFollowUp(fu.id, { status: 'COMPLETED' }),
                                'Follow-up marked completed.',
                              )
                            }
                            className="px-3.5 py-1.5 rounded-xl border border-[#00A878] bg-emerald-50/70 text-[#00916E] text-xs font-bold hover:bg-[#00A878] hover:text-white cursor-pointer transition-all"
                          >
                            Complete
                          </button>
                          <button
                            type="button"
                            disabled={busy === `fu-${fu.id}`}
                            onClick={() =>
                              void runAction(
                                `fu-${fu.id}`,
                                () => onUpdateFollowUp(fu.id, { status: 'CANCELLED' }),
                                'Follow-up cancelled.',
                              )
                            }
                            className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Internal Notes */}
          <section className="fintech-card p-6 sm:p-7 space-y-4">
            <div className="flex items-center gap-2.5">
              <MessageSquarePlus size={19} className="text-[#00A878]" />
              <h2 className="text-lg font-bold text-[#14243A]">
                Private Internal Notes (Staff Only)
              </h2>
            </div>

            <form onSubmit={handleNoteSubmit} className="space-y-3">
              <textarea
                rows={3}
                required
                maxLength={2000}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Add a private note for staff (never visible to customers)..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#14243A] placeholder:text-slate-500 focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none transition-all"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busy === 'note'}
                  className="min-h-[44px] px-5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#14243A] hover:border-[#292A87] hover:bg-slate-50 cursor-pointer transition-all"
                >
                  Add Internal Note
                </button>
              </div>
            </form>

            {application.internalNotes.length > 0 && (
              <ul className="divide-y divide-slate-100 border-t border-slate-100 text-sm">
                {application.internalNotes.map((note) => (
                  <li key={note.id} className="py-3.5">
                    <div className="flex items-center justify-between text-xs text-slate-700">
                      <strong className="text-[#14243A] text-sm">{note.author.fullName}</strong>
                      <span className="font-mono">{formatDateTime(note.createdAt)}</span>
                    </div>
                    <p className="mt-1.5 text-[#14243A] leading-relaxed">{note.content}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right column */}
        <aside className="space-y-6">
          {/* Advisor Assignment (SUPER_ADMIN only) */}
          {role === 'SUPER_ADMIN' && onAssign && (
            <section className="fintech-card p-6 sm:p-7 space-y-4">
              <div className="flex items-center gap-2.5">
                <UserCheck size={19} className="text-[#00A878]" />
                <h2 className="text-lg font-bold text-[#14243A]">Advisor Assignment</h2>
              </div>
              <form onSubmit={handleAssignSubmit} className="space-y-3.5 text-sm">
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
                      .map((adv) => ({
                        value: adv.id,
                        label: adv.fullName,
                      })),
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
          )}

          {/* Status Update */}
          <section className="fintech-card p-6 sm:p-7 space-y-4">
            <h2 className="text-lg font-bold text-[#14243A]">Update Application Status</h2>
            <form onSubmit={handleStatusSubmit} className="space-y-3.5 text-sm">
              <CustomSelect
                ariaLabel="Application status"
                value={nextStatus}
                onChange={(val) => setNextStatus(val as ApplicationStatus)}
                options={ALL_STATUSES.map((s) => ({
                  value: s,
                  label: s.replaceAll('_', ' '),
                }))}
              />
              <input
                type="text"
                maxLength={500}
                value={statusRemarks}
                onChange={(e) => setStatusRemarks(e.target.value)}
                placeholder="Customer-visible status note (optional)"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm text-[#14243A] placeholder:text-slate-500 focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none transition-all"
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

          {/* External Document Collection Tracking */}
          <section className="fintech-card p-6 sm:p-7 space-y-4">
            <h2 className="text-lg font-bold text-[#14243A]">
              External Document Collection
            </h2>
            <p className="text-[13px] text-slate-700 leading-relaxed">
              Record whether documents were collected manually outside the platform. Never store document files or numbers here.
            </p>
            <form onSubmit={handleExternalCollectionSubmit} className="space-y-3.5 text-sm">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={collectedExternally}
                  onChange={(e) => setCollectedExternally(e.target.checked)}
                  className="h-4 w-4 accent-[#00A878] rounded"
                />
                <span className="font-semibold text-[#14243A]">
                  Required documents collected externally
                </span>
              </label>

              {collectedExternally && (
                <label className="block">
                  <span className="block font-semibold text-[#14243A] mb-1.5">Date Collected</span>
                  <input
                    type="date"
                    value={collectionDate}
                    onChange={(e) => setCollectionDate(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm text-[#14243A] focus:border-[#00A878] focus:outline-none"
                  />
                </label>
              )}

              <textarea
                rows={2}
                maxLength={500}
                value={collectionNotes}
                onChange={(e) => setCollectionNotes(e.target.value)}
                placeholder="Internal remarks (optional)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#14243A] placeholder:text-slate-500 focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none transition-all"
              />

              <button
                type="submit"
                disabled={busy === 'external'}
                className="w-full min-h-[44px] px-5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#14243A] hover:border-[#292A87] hover:bg-slate-50 cursor-pointer transition-all"
              >
                Save Collection Status
              </button>
            </form>
          </section>

          {/* Status History */}
          <section className="fintech-card p-6 sm:p-7 space-y-4">
            <div className="flex items-center gap-2.5">
              <CalendarClock size={19} className="text-[#00A878]" />
              <h2 className="text-lg font-bold text-[#14243A]">Status History</h2>
            </div>
            <ul className="divide-y divide-slate-100 text-sm">
              {application.statusHistory.map((h) => (
                <li key={h.id} className="py-3">
                  <p className="font-bold text-[#14243A]">
                    {h.fromStatus ? `${h.fromStatus} → ` : ''}
                    {h.toStatus}
                  </p>
                  {h.remarks && <p className="text-slate-700 mt-0.5">{h.remarks}</p>}
                  <p className="text-xs font-mono text-slate-600 mt-1">
                    {h.changedBy?.fullName || 'Customer / System'} · {formatDateTime(h.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  )
}

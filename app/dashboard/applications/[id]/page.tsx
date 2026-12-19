'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, Check, Headset, Loader2 } from 'lucide-react'
import {
  ApiClientError,
  CustomerApplicationDetail,
  getCustomerApplicationDetail,
} from '@/lib/api'
import { useAutoRefresh } from '@/lib/useAutoRefresh'
import ApplicationTimeline from '@/components/customer/ApplicationTimeline'
import { formatDateTime, getStatusMeta } from '@/components/customer/statusUtils'

export default function CustomerApplicationDetailPage() {
  const params = useParams<{ id: string }>()
  const applicationId = String(params?.id ?? '')

  const [application, setApplication] = useState<CustomerApplicationDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const refreshDetail = useCallback(async (silent = false) => {
    if (!applicationId) return
    try {
      const res = await getCustomerApplicationDetail(applicationId)
      setApplication(res.application)
      if (!silent) setError('')
    } catch (err) {
      if (!silent) {
        setError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to load application details.',
        )
      }
    } finally {
      setLoading(false)
    }
  }, [applicationId])

  useEffect(() => {
    void refreshDetail(false)
  }, [refreshDetail])

  useAutoRefresh(() => refreshDetail(true), 5000, !loading && Boolean(applicationId))

  if (loading) {
    return (
      <div className="fintech-card p-10 flex items-center justify-center gap-2 text-xs text-[#64748B]">
        <Loader2 className="h-4 w-4 animate-spin text-[#00A878]" />
        Loading application details...
      </div>
    )
  }

  if (error || !application) {
    return (
      <div className="space-y-4">
        <Link
          href="/dashboard/applications"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#292D91] hover:text-[#00A878] transition-colors"
        >
          <ArrowLeft size={15} /> Back to My Applications
        </Link>
        <div
          role="alert"
          className="fintech-card border-red-200 bg-red-50 p-6 text-xs font-medium text-red-800"
        >
          {error || 'Application not found.'}
        </div>
      </div>
    )
  }

  const statusMeta = getStatusMeta(application.currentStatus)
  const checklist = Array.isArray(application.checklistSnapshot)
    ? application.checklistSnapshot
    : application.checklistSnapshot?.items ?? []

  return (
    <div className="space-y-6 animate-fade-up">
      <Link
        href="/dashboard/applications"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#292D91] hover:text-[#00A878] transition-colors"
      >
        <ArrowLeft size={15} /> Back to My Applications
      </Link>

      <div className="fintech-card p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-block font-mono text-xs font-bold text-[#292D91] bg-[#292D91]/8 px-2.5 py-0.5 rounded-full">
            {application.referenceId}
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#172F55] m-0">
            {application.service.name}
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-[#64748B] m-0">
            {application.service.category.name} · Submitted {formatDateTime(application.createdAt)}
          </p>
        </div>

        <span
          className={`inline-flex items-center px-3.5 py-1.5 rounded-full text-xs font-semibold border self-start sm:self-center ${statusMeta.badgeClass}`}
        >
          {statusMeta.label}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-6">
        <div className="space-y-6">
          <section className="fintech-card p-6">
            <h2 className="text-base font-extrabold text-[#172F55] mb-4 m-0">
              Application Timeline
            </h2>
            <ApplicationTimeline entries={application.statusHistory} />
          </section>

          <section className="fintech-card p-6 space-y-4">
            <div>
              <h2 className="text-base font-extrabold text-[#172F55] m-0">
                Indicative Document Checklist
              </h2>
              <p className="text-xs text-[#64748B] mt-1.5 m-0 leading-relaxed">
                Document requirements are indicative and may vary depending on the financial institution and service. Our team will contact you to confirm the exact requirements.
              </p>
            </div>
            {checklist.length > 0 ? (
              <ul className="divide-y divide-[#E2E8F0] border-t border-b border-[#E2E8F0] list-none p-0 m-0">
                {checklist.map((item, idx) => (
                  <li
                    key={`${item.documentName}-${idx}`}
                    className="py-3 flex items-center gap-3 text-xs sm:text-[13px] font-medium text-[#172F55]"
                  >
                    <span className="grid h-6 w-6 rounded-full place-items-center bg-[#00A878]/12 text-[#00A878] shrink-0">
                      <Check size={13} strokeWidth={2.2} />
                    </span>
                    <span>{item.documentName}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#64748B] m-0">
                Our team will share any indicative requirements directly during your follow-up call.
              </p>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <section className="fintech-card p-6 space-y-3.5">
            <h2 className="text-base font-extrabold text-[#172F55] m-0">Submission Details</h2>
            <dl className="space-y-2.5 text-xs m-0">
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">Reference ID</dt>
                <dd className="font-mono font-bold text-[#292D91] m-0">{application.referenceId}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">Preferred Time</dt>
                <dd className="font-medium text-[#172F55] m-0">
                  {application.preferredContactTime || 'Anytime'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">Last Updated</dt>
                <dd className="font-medium text-[#172F55] m-0">
                  {formatDateTime(application.updatedAt)}
                </dd>
              </div>
              {application.additionalMessage && (
                <div className="pt-3 border-t border-[#E2E8F0]">
                  <dt className="text-[#64748B] mb-1">Your Message</dt>
                  <dd className="text-[#172F55] leading-relaxed m-0">
                    {application.additionalMessage}
                  </dd>
                </div>
              )}
            </dl>
          </section>

          <section className="portal-sidebar-gradient rounded-[18px] text-white p-6 space-y-3 shadow-[0_14px_32px_rgba(23,47,85,0.18)]">
            <div className="flex items-center gap-2 text-[#6EE7B7]">
              <Headset size={18} />
              <span className="text-xs font-bold uppercase tracking-wider">Need Help?</span>
            </div>
            <h3 className="text-base font-extrabold text-white m-0">
              Questions about this enquiry?
            </h3>
            <p className="text-xs text-white/80 leading-relaxed m-0">
              Our team manually assists every enquiry and confirms requirements directly with you.
            </p>
            <Link
              href="/dashboard/support"
              className="inline-flex items-center justify-center w-full py-2.5 px-4 rounded-xl bg-white text-[#172F55] text-xs font-bold hover:bg-[#F4F7FC] transition-colors"
            >
              Contact Support
            </Link>
          </section>
        </aside>
      </div>
    </div>
  )
}

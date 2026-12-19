'use client'

import Link from 'next/link'
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Gauge,
  Loader2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import {
  ApiClientError,
  createCustomerCreditHealthRequest,
  CreditHealthContactMethod,
  CreditHealthServiceItem,
  CustomerCreditHealthRequest,
  getCustomerCreditHealthRequests,
  getCustomerCreditHealthServices,
} from '@/lib/api'
import { useAutoRefresh } from '@/lib/useAutoRefresh'
import { useCustomerPortal } from '@/components/customer/CustomerPortalContext'
import { formatDate } from '@/components/customer/statusUtils'
import CustomSelect from '@/components/ui/CustomSelect'
import {
  CREDIT_HEALTH_CONSENT_TEXT,
  CREDIT_HEALTH_FEE_NOTE,
  CREDIT_HEALTH_LEGAL_DISCLAIMER,
  formatInr,
  getCreditHealthStatusMeta,
} from '@/components/credit-health/creditHealthUtils'

const CALLBACK_TIMES = [
  'Anytime',
  'Morning (9 am – 12 pm)',
  'Afternoon (12 pm – 4 pm)',
  'Evening (4 pm – 7 pm)',
]

export default function CustomerCreditHealthPage() {
  const { user } = useCustomerPortal()
  const formSectionRef = useRef<HTMLDivElement>(null)

  const [services, setServices] = useState<CreditHealthServiceItem[]>([])
  const [requests, setRequests] = useState<CustomerCreditHealthRequest[]>([])
  const [loading, setLoading] = useState(true)

  const [showForm, setShowForm] = useState(false)
  const [selectedServiceId, setSelectedServiceId] = useState('')
  const [fullName, setFullName] = useState(user.fullName)
  const [mobile, setMobile] = useState(user.mobile)
  const [email, setEmail] = useState(user.email ?? '')
  const [preferredContactMethod, setPreferredContactMethod] =
    useState<CreditHealthContactMethod>('CALL')
  const [preferredContactTime, setPreferredContactTime] = useState('Anytime')
  const [customerDescription, setCustomerDescription] = useState('')
  const [consentAccepted, setConsentAccepted] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [successRef, setSuccessRef] = useState('')

  const loadData = useCallback(async (silent = false) => {
    try {
      const [svcRes, reqRes] = await Promise.all([
        getCustomerCreditHealthServices(),
        getCustomerCreditHealthRequests(),
      ])
      setServices(svcRes.services)
      setRequests(reqRes.requests)
      setSelectedServiceId((prev) => prev || svcRes.services[0]?.id || '')
    } catch {
      if (!silent) setError('Unable to load Credit Health services right now.')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData(false)
  }, [loadData])

  useAutoRefresh(() => loadData(true), 5000, !loading)

  function openServiceRequest(serviceId?: string) {
    if (serviceId) setSelectedServiceId(serviceId)
    setError('')
    setSuccessRef('')
    setShowForm(true)
    window.setTimeout(() => {
      formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setSuccessRef('')

    if (!consentAccepted) {
      setError('Please accept the consent statement before submitting your request.')
      return
    }

    setSubmitting(true)
    try {
      const res = await createCustomerCreditHealthRequest({
        serviceId: selectedServiceId,
        fullName: fullName.trim(),
        mobile: mobile.trim(),
        email: email.trim() || null,
        preferredContactMethod,
        preferredContactTime: preferredContactTime || null,
        customerDescription: customerDescription.trim(),
        consentAccepted: true,
      })
      setSuccessRef(res.request.referenceNumber)
      setCustomerDescription('')
      setConsentAccepted(false)
      setShowForm(false)
      await loadData(true)
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to submit your Credit Health request right now.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6 sm:space-y-7 animate-fade-up">
      {/* Header Card */}
      <div className="fintech-card p-6 sm:p-7 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-gradient-to-br from-[#00A878]/14 to-[#292D91]/10 blur-2xl"
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#00A878]">
              <ShieldCheck size={14} /> CREDIT HEALTH ASSISTANCE
            </span>
            <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#172F55] m-0">
              Credit Health
            </h1>
            <p className="mt-1.5 text-sm text-[#475569] max-w-2xl m-0">
              Request one-on-one assistance to review your credit report, understand negative or overdue entries, learn official dispute steps, or book a credit consultation with an SY advisor.
            </p>
          </div>

          <button
            type="button"
            onClick={() => openServiceRequest(services[0]?.id)}
            className="fintech-btn-primary inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm shrink-0 self-start sm:self-center cursor-pointer"
          >
            <Sparkles size={16} /> Request a Credit Health Service
          </button>
        </div>
      </div>

      {successRef && (
        <div
          role="status"
          className="fintech-card border-emerald-200 bg-emerald-50/80 p-5 flex items-start gap-3 text-sm text-[#172F55]"
        >
          <CheckCircle2 size={20} className="text-[#00A878] shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Credit Health request submitted ({successRef})</p>
            <p className="text-slate-700 mt-0.5">
              Our team has been notified and will contact you via your preferred method. You can track all updates below.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800"
        >
          {error}
        </div>
      )}

      {/* Service Cards */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-[#172F55] m-0">
              Credit Health Services
            </h2>
            <p className="text-xs sm:text-sm text-[#64748B] m-0 mt-1">
              Select a service below to request manual guidance from an SY Financial Services advisor.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="fintech-card p-10 flex items-center justify-center gap-2 text-sm text-[#64748B]">
            <Loader2 className="h-5 w-5 animate-spin text-[#00A878]" />
            Loading Credit Health services...
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {services.map((svc) => (
              <div
                key={svc.id}
                className="fintech-card fintech-card-hover p-6 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-base sm:text-lg font-extrabold text-[#172F55] m-0">
                      {svc.name}
                    </h3>
                    <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-sm font-extrabold text-[#00A878] shrink-0">
                      {formatInr(svc.price)}
                    </span>
                  </div>
                  <p className="mt-2.5 text-sm text-[#475569] leading-relaxed m-0">
                    {svc.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[#64748B]">
                    SY Consultation Fee
                  </span>
                  <button
                    type="button"
                    onClick={() => openServiceRequest(svc.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#172F55] hover:bg-[#292D91] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Request Service <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <p className="rounded-xl bg-[#F4F7FC] border border-[#E2E8F0] px-4 py-3 text-xs sm:text-[13px] text-[#475569] leading-relaxed">
          {CREDIT_HEALTH_FEE_NOTE}
        </p>
      </section>

      {/* Request Form */}
      {showForm && (
        <div ref={formSectionRef} className="fintech-card p-6 sm:p-7 space-y-5">
          <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
            <div>
              <h2 className="text-lg font-extrabold text-[#172F55] m-0">
                Request Credit Health Assistance
              </h2>
              <p className="text-xs sm:text-sm text-[#64748B] m-0 mt-1">
                Please never share bureau passwords, OTPs, card details, or UPI PINs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label="Close request form"
              className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-[#172F55] cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <CustomSelect
                  label="Selected Service"
                  required
                  searchable={services.length > 5}
                  value={selectedServiceId}
                  onChange={setSelectedServiceId}
                  options={services.map((s) => ({
                    value: s.id,
                    label: `${s.name} — ${formatInr(s.price)}`,
                  }))}
                />
              </div>

              <label className="block">
                <span className="block text-xs sm:text-sm font-semibold text-[#172F55] mb-1.5">
                  Full Name *
                </span>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full min-h-[48px] px-4 rounded-[12px] border border-[#E2E8F0] bg-white text-sm text-[#172B4D] focus:border-[#00A878] focus:ring-3 focus:ring-[#00A878]/15 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="block text-xs sm:text-sm font-semibold text-[#172F55] mb-1.5">
                  Mobile Number *
                </span>
                <input
                  type="tel"
                  required
                  maxLength={20}
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  className="w-full min-h-[48px] px-4 rounded-[12px] border border-[#E2E8F0] bg-white text-sm text-[#172B4D] focus:border-[#00A878] focus:ring-3 focus:ring-[#00A878]/15 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="block text-xs sm:text-sm font-semibold text-[#172F55] mb-1.5">
                  Email <span className="font-normal text-[#64748B]">(Optional)</span>
                </span>
                <input
                  type="email"
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[48px] px-4 rounded-[12px] border border-[#E2E8F0] bg-white text-sm text-[#172B4D] focus:border-[#00A878] focus:ring-3 focus:ring-[#00A878]/15 focus:outline-none"
                />
              </label>

              <CustomSelect
                label="Preferred Contact Method"
                required
                value={preferredContactMethod}
                onChange={(val) =>
                  setPreferredContactMethod(val as CreditHealthContactMethod)
                }
                options={[
                  { value: 'CALL', label: 'Phone Call' },
                  { value: 'WHATSAPP', label: 'WhatsApp' },
                ]}
              />

              <div className="sm:col-span-2">
                <CustomSelect
                  label="Preferred Contact Time (Optional)"
                  value={preferredContactTime}
                  onChange={setPreferredContactTime}
                  options={CALLBACK_TIMES.map((t) => ({ value: t, label: t }))}
                />
              </div>

              <label className="block sm:col-span-2">
                <span className="block text-xs sm:text-sm font-semibold text-[#172F55] mb-1.5">
                  Describe Your Concern *
                </span>
                <textarea
                  rows={3}
                  required
                  minLength={10}
                  maxLength={2000}
                  value={customerDescription}
                  onChange={(e) => setCustomerDescription(e.target.value)}
                  placeholder="Briefly describe what you would like help reviewing or understanding (e.g., closed loan showing open, unfamiliar enquiry, or general credit profile questions)."
                  className="w-full p-3.5 rounded-[12px] border border-[#E2E8F0] bg-white text-sm text-[#172B4D] focus:border-[#00A878] focus:ring-3 focus:ring-[#00A878]/15 focus:outline-none"
                />
              </label>
            </div>

            <label className="flex items-start gap-3 rounded-xl bg-[#F4F7FC] border border-[#E2E8F0] p-4 text-xs sm:text-sm text-[#334155] leading-relaxed cursor-pointer">
              <input
                type="checkbox"
                checked={consentAccepted}
                onChange={(e) => setConsentAccepted(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#00A878] rounded shrink-0"
              />
              <span>{CREDIT_HEALTH_CONSENT_TEXT}</span>
            </label>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-5 min-h-[46px] rounded-xl border border-[#E2E8F0] bg-white text-sm font-semibold text-[#172F55] hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="fintech-btn-primary inline-flex items-center gap-2 px-6 min-h-[46px] rounded-xl text-sm cursor-pointer disabled:opacity-60"
              >
                {submitting && <Loader2 size={16} className="animate-spin" />}
                Submit Request
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Circular CIBIL Coming Soon Feature Card */}
      <section
        aria-label="Check Your CIBIL Score – Coming Soon"
        className="fintech-card p-6 sm:p-8 bg-gradient-to-br from-white via-[#F4F7FC]/75 to-[#EEFBF7]/85 animate-fade-up"
      >
        <div className="flex flex-col md:flex-row items-center gap-7 md:gap-10">
          {/* Circular Badge Visual (Informational Only) */}
          <div className="relative pt-3 shrink-0 mx-auto md:mx-0">
            <span className="absolute top-0 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap px-3.5 py-1 rounded-full bg-gradient-to-r from-[#292D91] to-[#00A878] text-white text-[10.5px] font-extrabold tracking-[0.14em] uppercase shadow-md ring-4 ring-white">
              COMING SOON
            </span>
            <div
              aria-hidden="false"
              className="w-48 h-48 sm:w-52 sm:h-52 rounded-full bg-gradient-to-br from-[#F4F7FC] via-white to-[#EEFBF7] border-2 border-[#00A878]/30 shadow-[0_14px_38px_rgba(23,47,85,0.10)] flex flex-col items-center justify-center text-center px-6 transition-all duration-300 hover:scale-[1.03] hover:border-[#00A878]/55 hover:shadow-[0_18px_44px_rgba(23,47,85,0.15)] select-none"
            >
              <span className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-[#292D91]/10 to-[#00A878]/15 text-[#00A878] mb-2.5">
                <Gauge size={22} />
              </span>
              <span className="text-xs font-extrabold tracking-[0.18em] uppercase text-[#292D91]">
                CIBIL
              </span>
              <span className="mt-1 text-base sm:text-lg font-extrabold text-[#172F55] leading-snug">
                Check Your Credit Score
              </span>
            </div>
          </div>

          {/* Description & Official CIBIL Redirect */}
          <div className="flex-1 text-center md:text-left space-y-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#172F55] m-0">
                Check Your CIBIL Score – Coming Soon!
              </h2>
              <p className="mt-2 text-sm text-[#475569] leading-relaxed max-w-xl mx-auto md:mx-0 m-0">
                Get ready to access your credit report and check your CIBIL score directly from your SY Financial Services account. We&apos;re working on bringing this convenience to you. Stay tuned!
              </p>
            </div>

            <div className="pt-4 border-t border-[#E2E8F0] space-y-2.5">
              <p className="text-sm font-bold text-[#172F55] m-0">
                Want to check your CIBIL report now?
              </p>
              <div className="flex flex-col sm:flex-row items-center md:items-start gap-3">
                <a
                  href="https://www.cibil.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-[#292D91]/25 bg-white text-sm font-bold text-[#292D91] hover:bg-[#292D91] hover:!text-white shadow-xs transition-all shrink-0"
                >
                  Visit Official CIBIL Website <ExternalLink size={15} />
                </a>
              </div>
              <p className="text-xs text-[#64748B] m-0">
                You can currently access your credit report through the official CIBIL website.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* My Credit Health Requests */}
      <section className="space-y-4">
        <h2 className="text-lg font-extrabold text-[#172F55] m-0">
          My Credit Health Requests
        </h2>

        {loading ? (
          <div className="fintech-card p-10 flex items-center justify-center gap-2 text-sm text-[#64748B]">
            <Loader2 className="h-4 w-4 animate-spin text-[#00A878]" />
            Loading your requests...
          </div>
        ) : requests.length === 0 ? (
          <div className="fintech-card p-10 text-center text-sm text-[#64748B]">
            You have not submitted any Credit Health requests yet. Choose a service above to get started.
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map((req) => {
              const meta = getCreditHealthStatusMeta(req.status)
              const latestUpdate =
                req.advisorResponse ||
                req.statusTimeline?.[req.statusTimeline.length - 1]?.note ||
                'Request received. An advisor will review and reach out.'
              return (
                <div
                  key={req.id}
                  className="fintech-card fintech-card-hover p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-xs font-bold text-[#00A878] bg-[#00A878]/10 px-2.5 py-0.5 rounded-full">
                        {req.referenceNumber}
                      </span>
                      <span
                        className={`inline-flex items-center px-3 py-0.5 rounded-full text-xs font-semibold border ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      <span className="text-xs font-semibold text-[#64748B]">
                        {formatDate(req.createdAt)}
                      </span>
                    </div>

                    <h3 className="text-base font-extrabold text-[#172F55] m-0">
                      {req.serviceNameSnapshot}{' '}
                      <span className="text-sm font-semibold text-[#64748B]">
                        ({formatInr(req.servicePriceSnapshot)})
                      </span>
                    </h3>

                    {req.assignedAdvisor && (
                      <p className="text-xs font-medium text-[#475569] m-0">
                        Advisor: <strong className="text-[#172F55]">{req.assignedAdvisor.fullName}</strong>
                      </p>
                    )}

                    <p className="text-xs sm:text-sm text-[#475569] line-clamp-2 m-0">
                      {latestUpdate}
                    </p>
                  </div>

                  <Link
                    href={`/dashboard/credit-health/${req.id}`}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F4F7FC] hover:bg-[#172F55] text-xs sm:text-sm font-bold text-[#172F55] hover:!text-white transition-all shrink-0 self-start sm:self-center"
                  >
                    View Details <ArrowRight size={14} />
                  </Link>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Legal Disclaimer */}
      <footer className="rounded-2xl border border-[#E2E8F0] bg-white/80 p-5 text-xs text-[#64748B] leading-relaxed">
        <strong className="text-[#172F55]">Important Disclaimer:</strong>{' '}
        {CREDIT_HEALTH_LEGAL_DISCLAIMER}
      </footer>
    </div>
  )
}

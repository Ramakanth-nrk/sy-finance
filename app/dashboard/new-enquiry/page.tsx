'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { FormEvent, Suspense, useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  FileText,
  Loader2,
  ShieldCheck,
} from 'lucide-react'
import {
  ApiClientError,
  getPublicServices,
  PublicCategoryItem,
  submitCustomerApplication,
} from '@/lib/api'
import { useCustomerPortal } from '@/components/customer/CustomerPortalContext'
import CustomSelect from '@/components/ui/CustomSelect'
import { services as staticServices } from '@/lib/services'

const CALLBACK_TIMES = ['10 AM – 1 PM', '1 PM – 4 PM', '4 PM – 7 PM']

interface ServiceOption {
  id: string
  name: string
  slug: string
  categoryName: string
  shortDescription: string
  checklists: Array<{ documentName: string; description?: string | null }>
}

function createIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `cust-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function NewEnquiryContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const initialServiceParam = searchParams.get('service') ?? ''
  const { user, refreshPortal } = useCustomerPortal()

  const [services, setServices] = useState<ServiceOption[]>(() =>
    staticServices.map((s) => ({
      id: s.slug,
      name: s.title,
      slug: s.slug,
      categoryName: s.category,
      shortDescription: s.description,
      checklists: (s.documents ?? []).map((d) => ({ documentName: d })),
    })),
  )

  const [selectedService, setSelectedService] = useState<string>(initialServiceParam || '')
  const [city, setCity] = useState<string>(user.customerProfile?.city ?? '')
  const [preferredContactTime, setPreferredContactTime] = useState<string>(
    user.customerProfile?.preferredContactTime || CALLBACK_TIMES[0],
  )
  const [message, setMessage] = useState<string>('')
  const [consent, setConsent] = useState<boolean>(false)
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => createIdempotencyKey())

  const [loadingServices, setLoadingServices] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState<{
    id: string
    referenceId: string
    serviceName: string
  } | null>(null)

  useEffect(() => {
    let active = true
    void getPublicServices()
      .then((res) => {
        if (!active) return
        const flattened: ServiceOption[] = res.categories.flatMap((cat: PublicCategoryItem) =>
          cat.services.map((svc) => ({
            id: svc.id,
            name: svc.name,
            slug: svc.slug,
            categoryName: cat.name,
            shortDescription: svc.shortDescription,
            checklists: svc.checklists ?? [],
          })),
        )
        if (flattened.length > 0) {
          setServices(flattened)
          setSelectedService((prev) => {
            if (prev) {
              const matched = flattened.find(
                (s) => s.id === prev || s.slug === prev || s.name.toLowerCase() === prev.toLowerCase(),
              )
              if (matched) return matched.id
            }
            return flattened[0].id
          })
        }
      })
      .catch(() => {
        setSelectedService((prev) => prev || staticServices[0]?.slug || '')
      })
      .finally(() => {
        if (active) setLoadingServices(false)
      })
    return () => {
      active = false
    }
  }, [])

  const activeService = useMemo(() => {
    return (
      services.find(
        (s) => s.id === selectedService || s.slug === selectedService || s.name === selectedService,
      ) ?? services[0]
    )
  }, [services, selectedService])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    if (!activeService) {
      setError('Please select a financial service.')
      return
    }
    if (!consent) {
      setError('Please confirm your consent so our advisor can contact you.')
      return
    }

    setSubmitting(true)
    try {
      const res = await submitCustomerApplication({
        service: activeService.id,
        city: city.trim() || undefined,
        preferredContactTime: preferredContactTime.trim() || undefined,
        message: message.trim() || undefined,
        idempotencyKey,
        consent: true,
      })

      setSubmitted({
        id: res.application.id,
        referenceId: res.referenceId,
        serviceName: activeService.name,
      })
      void refreshPortal()
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        router.replace('/login?reason=session_expired')
        return
      }
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to submit your enquiry right now. Please try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  function handleResetForAnother() {
    setSubmitted(null)
    setMessage('')
    setConsent(false)
    setError('')
    setIdempotencyKey(createIdempotencyKey())
  }

  if (submitted) {
    return (
      <div className="space-y-6 animate-fade-up">
        <div className="fintech-card p-6 sm:p-8 max-w-2xl mx-auto space-y-6" role="status">
          <div className="flex items-start gap-4">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#00A878] text-white shrink-0 shadow-sm">
              <CheckCircle2 size={24} />
            </span>
            <div>
              <span className="inline-block text-[11px] font-bold uppercase tracking-[0.1em] text-[#00A878]">
                ENQUIRY CONFIRMED
              </span>
              <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold text-[#172F55] m-0">
                Your enquiry has been submitted!
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-[#64748B] m-0 leading-relaxed">
                Our advisor will review your request and contact you on your registered mobile number.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F4F7FC] p-5 space-y-3 text-xs sm:text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#64748B]">Reference ID</span>
              <span className="font-mono font-bold text-[#292D91] text-base">
                {submitted.referenceId}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#64748B]">Selected Service</span>
              <span className="font-semibold text-[#172F55]">{submitted.serviceName}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#64748B]">Customer</span>
              <span className="font-medium text-[#172F55]">
                {user.fullName} ({user.mobile})
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href={`/dashboard/applications/${submitted.id}`}
              className="fintech-btn-primary inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-xs sm:text-sm"
            >
              View Application <ArrowRight size={15} />
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-[#E2E8F0] bg-white text-xs sm:text-sm font-semibold text-[#172F55] hover:border-[#292D91]/40 transition-colors"
            >
              Back to Dashboard
            </Link>
            <button
              type="button"
              onClick={handleResetForAnother}
              className="inline-flex items-center justify-center px-4 py-3 rounded-xl text-xs sm:text-sm font-semibold text-[#292D91] hover:text-[#00A878] transition-colors cursor-pointer"
            >
              Submit another enquiry
            </button>
          </div>
        </div>
      </div>
    )
  }

  const inputClass =
    'w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white focus:border-[#292D91] focus:ring-3 focus:ring-[#292D91]/10 focus:outline-none text-sm text-[#172F55] transition-all'
  const labelClass = 'block text-xs font-semibold text-[#172F55] mb-1.5'

  return (
    <div className="space-y-6 animate-fade-up">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#292D91] hover:text-[#00A878] transition-colors"
      >
        <ArrowLeft size={15} /> Back to Dashboard
      </Link>

      <div className="fintech-card p-5 sm:p-6">
        <span className="inline-block text-[11px] font-bold uppercase tracking-[0.1em] text-[#00A878]">
          NEW SERVICE ENQUIRY
        </span>
        <h1 className="mt-1 text-xl sm:text-3xl font-extrabold tracking-tight text-[#172F55] m-0">
          Submit a New Enquiry
        </h1>
        <p className="mt-1.5 text-xs sm:text-sm text-[#64748B] m-0">
          Your verified profile details are already linked. No document upload or extra OTP is required.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-6 items-start">
        {/* Enquiry Form Card */}
        <form onSubmit={handleSubmit} className="fintech-card p-5 sm:p-7 space-y-5">
          {/* Verified Customer Summary */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F4F7FC] p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#00A878] m-0">
                Verified Account
              </p>
              <p className="text-sm font-extrabold text-[#172F55] m-0 mt-0.5">
                {user.fullName}
              </p>
              <p className="text-xs font-mono text-[#475569] m-0 mt-0.5">
                {user.mobile}
                {user.email ? ` · ${user.email}` : ''}
              </p>
            </div>
            <Link
              href="/dashboard/profile"
              className="text-xs font-semibold text-[#292D91] hover:text-[#00A878] transition-colors"
            >
              Edit Profile
            </Link>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <span className={labelClass}>Select Financial Service *</span>
              <CustomSelect
                required
                searchable
                loading={loadingServices}
                searchPlaceholder="Search financial services..."
                placeholder="Select a service"
                ariaLabel="Select Financial Service"
                value={activeService?.id ?? ''}
                onChange={setSelectedService}
                options={services.map((svc) => ({
                  value: svc.id,
                  label: `${svc.categoryName} — ${svc.name}`,
                  keywords: `${svc.categoryName} ${svc.name}`,
                }))}
              />
            </div>

            <label className="block">
              <span className={labelClass}>
                City <span className="font-normal text-[#64748B]">(Optional)</span>
              </span>
              <input
                type="text"
                maxLength={100}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Your city"
                className={inputClass}
              />
            </label>

            <div className="block">
              <span className={labelClass}>Preferred Callback Time</span>
              <CustomSelect
                value={preferredContactTime}
                onChange={setPreferredContactTime}
                ariaLabel="Preferred Callback Time"
                options={CALLBACK_TIMES.map((time) => ({
                  value: time,
                  label: time,
                }))}
              />
            </div>

            <label className="block sm:col-span-2">
              <span className={labelClass}>
                Additional Details <span className="font-normal text-[#64748B]">(Optional)</span>
              </span>
              <textarea
                rows={3}
                maxLength={1000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share any context about your requirement so our advisor can prepare."
                className="w-full p-3.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white focus:border-[#292D91] focus:ring-3 focus:ring-[#292D91]/10 focus:outline-none text-sm text-[#172F55] transition-all resize-y"
              />
            </label>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[#334155] leading-relaxed cursor-pointer">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              required
              className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#00A878] shrink-0"
            />
            <span>
              I consent to SY Financial Services contacting me regarding this enquiry. No document upload or automated eligibility check is performed here.
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting || loadingServices}
            className="fintech-btn-primary w-full h-12 rounded-xl text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Submitting Enquiry...
              </>
            ) : (
              <>
                Submit Enquiry <ArrowUpRight size={16} />
              </>
            )}
          </button>
        </form>

        {/* Right Side: Indicative Checklist Preview */}
        <aside className="space-y-5">
          <div className="fintech-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#00A878]/12 text-[#00A878]">
                <FileText size={18} />
              </span>
              <div>
                <h2 className="text-sm font-extrabold text-[#172F55] m-0">
                  Indicative Document Checklist
                </h2>
                <p className="text-[11px] text-[#64748B] m-0">
                  {activeService?.name ?? 'Selected service'}
                </p>
              </div>
            </div>

            {activeService?.shortDescription && (
              <p className="text-xs text-[#475569] leading-relaxed m-0">
                {activeService.shortDescription}
              </p>
            )}

            {activeService && activeService.checklists.length > 0 ? (
              <ul className="divide-y divide-[#E2E8F0] border-t border-b border-[#E2E8F0] list-none p-0 m-0">
                {activeService.checklists.map((item, idx) => (
                  <li
                    key={`${item.documentName}-${idx}`}
                    className="py-2.5 flex items-center gap-2.5 text-xs font-medium text-[#172F55]"
                  >
                    <span className="grid h-5 w-5 rounded-full place-items-center bg-[#00A878]/12 text-[#00A878] shrink-0">
                      <Check size={12} strokeWidth={2.2} />
                    </span>
                    <span>{item.documentName}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#64748B] m-0">
                Our advisor will confirm any indicative documents during your callback.
              </p>
            )}

            <div className="flex items-start gap-2 text-[11px] text-[#64748B] leading-relaxed">
              <ShieldCheck size={15} className="text-[#00A878] shrink-0 mt-0.5" />
              <span>
                Document requirements are indicative and may vary depending on the financial institution and service.
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

export default function CustomerNewEnquiryPage() {
  return (
    <Suspense
      fallback={
        <div className="fintech-card p-10 flex items-center justify-center gap-2 text-xs text-[#64748B]">
          <Loader2 className="h-4 w-4 animate-spin text-[#00A878]" />
          Loading enquiry form...
        </div>
      }
    >
      <NewEnquiryContent />
    </Suspense>
  )
}

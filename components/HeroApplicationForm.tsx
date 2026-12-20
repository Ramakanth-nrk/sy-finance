'use client'

import Link from 'next/link'
import { FormEvent, useEffect, useState } from 'react'
import CustomSelect from '@/components/ui/CustomSelect'
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Phone,
  Send,
} from 'lucide-react'
import BrandLoader from '@/components/ui/BrandLoader'
import {
  ApiClientError,
  requestCustomerOtp,
  submitPublicApplication,
  verifyCustomerOtp,
} from '@/lib/api'

export interface HeroServiceOption {
  id?: string
  name: string
  slug: string
}

type FormStep = 'form' | 'otp' | 'submitting_app' | 'success'

const CALLBACK_TIMES = ['10 AM – 1 PM', '1 PM – 4 PM', '4 PM – 7 PM']

export default function HeroApplicationForm({
  services,
}: {
  services: HeroServiceOption[]
}) {
  const [step, setStep] = useState<FormStep>('form')

  const [fullName, setFullName] = useState('')
  const [mobileDigits, setMobileDigits] = useState('')
  const [selectedService, setSelectedService] = useState(
    services[0]?.id || services[0]?.slug || 'personal-loan',
  )
  const [callbackTime, setCallbackTime] = useState(CALLBACK_TIMES[0])
  const [consent, setConsent] = useState(false)
  const [email, setEmail] = useState('')

  const [otp, setOtp] = useState('')
  const [developmentOtp, setDevelopmentOtp] = useState('')
  const [copiedOtp, setCopiedOtp] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const [idempotencyKey, setIdempotencyKey] = useState('')
  const [isVerified, setIsVerified] = useState(false)

  const [referenceId, setReferenceId] = useState('')
  const [verifiedMobileDisplay, setVerifiedMobileDisplay] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [cooldown])

  const selectedServiceName =
    services.find((s) => (s.id || s.slug) === selectedService)?.name ||
    services.find((s) => s.slug === selectedService)?.name ||
    'Selected Service'

  function getNormalizedMobile() {
    const cleaned = mobileDigits.replace(/\D/g, '')
    return cleaned.length === 10 ? `91${cleaned}` : cleaned
  }

  async function handleRequestOtp(event?: FormEvent) {
    if (event) event.preventDefault()
    setError('')

    if (fullName.trim().length < 2) {
      setError('Please enter your full name.')
      return
    }

    const digits = mobileDigits.replace(/\D/g, '')
    if (!/^[6-9]\d{9}$/.test(digits)) {
      setError('Enter a valid 10-digit Indian mobile number.')
      return
    }

    if (!selectedService) {
      setError('Please select a financial service.')
      return
    }

    if (!callbackTime) {
      setError('Please select your preferred callback time.')
      return
    }

    if (!consent) {
      setError('Please confirm your consent to be contacted regarding this request.')
      return
    }

    const key =
      idempotencyKey ||
      (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`)
    setIdempotencyKey(key)

    setLoading(true)
    try {
      const res = await requestCustomerOtp(`91${digits}`)
      setDevelopmentOtp(res.developmentOtp ?? '')
      setCopiedOtp(false)
      setCooldown(60)
      setStep('otp')
    } catch (err) {
      if (err instanceof ApiClientError) {
        const retry = (err.details as { retryAfterSeconds?: number } | undefined)?.retryAfterSeconds
        if (retry) setCooldown(retry)
        setError(err.message)
      } else {
        setError('Unable to send verification OTP. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  async function submitAuthenticatedApplication(key: string) {
    const res = await submitPublicApplication({
      fullName: fullName.trim(),
      mobile: getNormalizedMobile(),
      email: email.trim() || undefined,
      service: selectedService,
      preferredContactTime: callbackTime,
      idempotencyKey: key,
      consent: true,
    })
    setReferenceId(res.referenceId)
    setVerifiedMobileDisplay(`+91 ${mobileDigits.replace(/\D/g, '')}`)
    setStep('success')
  }

  async function handleVerifyAndSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')

    if (!isVerified && !/^\d{6}$/.test(otp.trim())) {
      setError('Enter the 6-digit OTP sent to your mobile number.')
      return
    }

    setLoading(true)
    try {
      if (!isVerified) {
        await verifyCustomerOtp({
          mobile: getNormalizedMobile(),
          otp: otp.trim(),
          fullName: fullName.trim(),
          email: email.trim() || undefined,
        })
        setIsVerified(true)
      }

      setStep('submitting_app')
      await submitAuthenticatedApplication(idempotencyKey)
    } catch (err) {
      setStep('otp')
      if (err instanceof ApiClientError) {
        setError(err.message)
      } else {
        setError('Unable to complete your application. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  if (step === 'success') {
    return (
      <div
        role="status"
        className="bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-7 shadow-[0_12px_36px_rgba(23,32,51,0.07)] space-y-5"
      >
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-[#00A897] text-white shrink-0">
            <CheckCircle2 size={22} />
          </span>
          <div>
            <h2 className="text-xl font-extrabold text-[#082B51] m-0">
              Your enquiry has been submitted!
            </h2>
            <p className="text-xs text-[#687385] m-0 mt-0.5">
              Our advisor will review your enquiry and contact you shortly.
            </p>
          </div>
        </div>

        <div className="bg-[#F5F7FA] border border-[#E5E7EB] rounded-xl p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#687385]">Reference ID</span>
            <span className="font-mono font-bold text-[#00A897] text-sm">{referenceId}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#687385]">Selected Service</span>
            <span className="font-semibold text-[#082B51]">{selectedServiceName}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#687385]">Verified Mobile</span>
            <span className="font-mono text-[#082B51]">{verifiedMobileDisplay}</span>
          </div>
        </div>

        <Link
          href="/dashboard/applications"
          className="w-full inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-[#00A897] hover:bg-[#008f81] text-white text-sm font-semibold transition-colors"
        >
          Open Customer Portal <ArrowRight size={16} />
        </Link>
      </div>
    )
  }

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-[18px] sm:rounded-[20px] p-5 sm:p-7 shadow-[0_14px_36px_rgba(20,36,58,0.08)]">
      <div className="mb-4 sm:mb-5">
        <h2 className="text-lg sm:text-[22px] font-extrabold text-[#14243A] leading-snug m-0">
          Start a service application
        </h2>
        <p className="mt-1 sm:mt-1.5 text-xs sm:text-[13px] text-[#64748B] leading-relaxed m-0">
          No document upload needed right now. Receive a reference ID after completing your enquiry.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 border border-red-200 bg-red-50 rounded-lg px-3.5 py-2.5 text-xs text-red-800"
        >
          {error}
        </div>
      )}

      {step === 'form' ? (
        <form onSubmit={handleRequestOtp} className="space-y-4">
          <label className="block">
            <span className="block text-xs font-semibold text-[#172033] mb-1">
              Full name *
            </span>
            <input
              type="text"
              required
              maxLength={100}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Enter your full name"
              className="w-full h-11 px-3.5 border border-[#E5E7EB] rounded-lg text-sm text-[#172033] focus:border-[#00A897] focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="block text-xs font-semibold text-[#172033] mb-1">
              Mobile number *
            </span>
            <div className="flex items-center h-11 border border-[#E5E7EB] rounded-lg focus-within:border-[#00A897] overflow-hidden bg-white">
              <span className="inline-flex items-center gap-1.5 px-3 h-full bg-[#F5F7FA] border-r border-[#E5E7EB] text-xs font-semibold text-[#082B51] shrink-0">
                <Phone size={13} className="text-[#00A897]" />
                +91
              </span>
              <input
                type="tel"
                inputMode="numeric"
                required
                maxLength={10}
                value={mobileDigits}
                onChange={(e) => setMobileDigits(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="10-digit mobile number"
                className="w-full h-full px-3 text-sm text-[#172033] focus:outline-none"
              />
            </div>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <CustomSelect
              label="Service"
              required
              searchable
              searchPlaceholder="Search services..."
              value={selectedService}
              onChange={setSelectedService}
              options={services.map((svc) => ({
                value: svc.id || svc.slug,
                label: svc.name,
              }))}
            />

            <CustomSelect
              label="Callback time"
              required
              value={callbackTime}
              onChange={setCallbackTime}
              options={CALLBACK_TIMES.map((slot) => ({
                value: slot,
                label: slot,
              }))}
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[#687385] leading-relaxed cursor-pointer">
            <input
              type="checkbox"
              required
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#00A897] shrink-0"
            />
            <span>
              I consent to SY Financial Services contacting me regarding this request.
            </span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-[#00A897] hover:bg-[#008f81] text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <BrandLoader variant="inline" inverted message="Sending OTP..." />
            ) : (
              <>
                <Send size={15} />
                Submit Application →
              </>
            )}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyAndSubmit} className="space-y-4">
          <div className="flex items-center justify-between bg-[#F5F7FA] border border-[#E5E7EB] rounded-lg px-3.5 py-2.5 text-xs text-[#082B51]">
            <span>
              Verifying <strong>+91 {mobileDigits}</strong>
            </span>
            {!isVerified && (
              <button
                type="button"
                onClick={() => {
                  setStep('form')
                  setOtp('')
                  setDevelopmentOtp('')
                  setError('')
                }}
                className="font-semibold text-[#00A897] hover:underline cursor-pointer"
              >
                Edit
              </button>
            )}
          </div>

          {developmentOtp && !isVerified && (
            <div className="border border-amber-300 bg-amber-50 rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div>
                <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-800">
                  DEVELOPMENT ONLY
                </span>
                <p className="text-xs font-semibold text-[#082B51] font-mono m-0 mt-0.5">
                  Development OTP: {developmentOtp}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(developmentOtp)
                  setCopiedOtp(true)
                  setTimeout(() => setCopiedOtp(false), 2000)
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-[#E5E7EB] bg-white rounded text-[11px] font-semibold text-[#082B51] cursor-pointer shrink-0"
              >
                {copiedOtp ? <Check size={13} className="text-[#00A897]" /> : <Copy size={13} />}
                {copiedOtp ? 'Copied' : 'Copy'}
              </button>
            </div>
          )}

          {!isVerified && (
            <>
              <label className="block">
                <span className="block text-xs font-semibold text-[#172033] mb-1">
                  6-Digit OTP *
                </span>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#687385]" />
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit OTP"
                    className="w-full h-11 pl-10 pr-3 border border-[#E5E7EB] rounded-lg font-mono text-base tracking-[0.25em] text-[#082B51] focus:border-[#00A897] focus:outline-none"
                  />
                </div>
              </label>

              <label className="block">
                <span className="block text-xs font-semibold text-[#172033] mb-1">
                  Email Address <span className="font-normal text-[#687385]">(Optional)</span>
                </span>
                <input
                  type="email"
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-10 px-3 border border-[#E5E7EB] rounded-lg text-xs text-[#172033] focus:border-[#00A897] focus:outline-none"
                />
              </label>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-[#00A897] hover:bg-[#008f81] text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <BrandLoader
                variant="inline"
                inverted
                message={step === 'submitting_app' ? 'Creating Application...' : 'Verifying OTP...'}
              />
            ) : isVerified ? (
              <>
                Complete Application <ArrowRight size={16} />
              </>
            ) : (
              <>
                Verify &amp; Continue <ArrowRight size={16} />
              </>
            )}
          </button>

          {!isVerified && (
            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-[#687385]">Didn&apos;t receive the code?</span>
              <button
                type="button"
                disabled={cooldown > 0 || loading}
                onClick={() => void handleRequestOtp()}
                className="font-semibold text-[#00A897] disabled:text-[#687385] disabled:cursor-not-allowed hover:underline cursor-pointer"
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
              </button>
            </div>
          )}
        </form>
      )}
    </div>
  )
}

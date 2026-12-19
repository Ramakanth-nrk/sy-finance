'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { FormEvent, useEffect, useState } from 'react'
import { ArrowRight, Check, CheckCircle2, Copy, KeyRound, Loader2, Phone, ShieldCheck } from 'lucide-react'
import { ApiClientError, requestCustomerOtp, verifyCustomerOtp } from '@/lib/api'

interface CustomerAuthFormProps {
  mode: 'login' | 'register'
}

export default function CustomerAuthForm({ mode }: CustomerAuthFormProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const nextPath = searchParams.get('next')
  const reason = searchParams.get('reason')
  const safeRedirect = nextPath && nextPath.startsWith('/dashboard') ? nextPath : '/dashboard'

  const [step, setStep] = useState<'details' | 'otp'>('details')
  const [fullName, setFullName] = useState('')
  const [mobile, setMobile] = useState('')
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [otp, setOtp] = useState('')
  const [developmentOtp, setDevelopmentOtp] = useState('')
  const [testOtp, setTestOtp] = useState('')
  const [copiedOtp, setCopiedOtp] = useState(false)

  const [cooldown, setCooldown] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [statusMessage, setStatusMessage] = useState('')

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [cooldown])

  function normalizePhone(value: string) {
    return value.replace(/[\s()+-]/g, '')
  }

  async function handleRequestOtp(event?: FormEvent) {
    if (event) event.preventDefault()
    setError('')
    setStatusMessage('')

    const cleaned = normalizePhone(mobile)
    if (!/^\d{10,15}$/.test(cleaned)) {
      setError('Enter a valid 10 to 15 digit mobile number.')
      return
    }

    if (mode === 'register') {
      if (fullName.trim().length < 2) {
        setError('Please enter your full name.')
        return
      }
      if (!consent) {
        setError('Please agree to the Terms & Conditions and Privacy Policy to continue.')
        return
      }
    }

    setLoading(true)
    try {
      const res = await requestCustomerOtp(cleaned)
      setStep('otp')
      setCooldown(60)
      setTestOtp(res.otpDeliveryMode === 'test' && res.testOtp ? res.testOtp : '')
      setDevelopmentOtp(res.developmentOtp ?? '')
      setCopiedOtp(false)
      setStatusMessage(
        res.otpDeliveryMode === 'test'
          ? `Test OTP active (SMS delivery is disabled). Enter the 6-digit verification code (valid for ${res.expiresInMinutes} minutes).`
          : `${res.message}. Enter the 6-digit verification code (valid for ${res.expiresInMinutes} minutes).`,
      )
    } catch (err) {
      if (err instanceof ApiClientError) {
        const retry = (err.details as { retryAfterSeconds?: number } | undefined)?.retryAfterSeconds
        if (retry) setCooldown(retry)
        setError(err.message)
      } else {
        setError('Unable to send OTP right now. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  async function handleVerifyOtp(event: FormEvent) {
    event.preventDefault()
    setError('')
    setStatusMessage('')

    const cleaned = normalizePhone(mobile)
    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Enter the 6-digit OTP sent to your mobile number.')
      return
    }

    setLoading(true)
    try {
      await verifyCustomerOtp({
        mobile: cleaned,
        otp: otp.trim(),
        ...(mode === 'register' ? { fullName: fullName.trim(), email: email.trim() || undefined } : {}),
      })
      setStatusMessage('Verified! Redirecting to your dashboard...')
      router.replace(safeRedirect)
      router.refresh()
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message)
      } else {
        setError('Unable to verify OTP. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  const inputClass =
    'w-full h-12 px-4 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white focus:border-[#292A87] focus:ring-3 focus:ring-[#292A87]/10 focus:outline-none text-[15px] text-[#14243A] placeholder:text-[#64748B] transition-all'
  const iconInputClass =
    'w-full h-12 pl-11 pr-4 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white focus:border-[#292A87] focus:ring-3 focus:ring-[#292A87]/10 focus:outline-none text-[15px] text-[#14243A] placeholder:text-[#64748B] transition-all'

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-[20px] p-6 sm:p-8 shadow-[0_18px_45px_rgba(20,36,58,0.08)]">
      <div className="mb-6">
        <span className="inline-block text-xs font-bold tracking-[0.1em] uppercase text-[#08A85A]">
          {mode === 'login' ? 'CUSTOMER PORTAL LOGIN' : 'CREATE CUSTOMER ACCOUNT'}
        </span>
        <h2 className="mt-2 text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#14243A] m-0">
          {mode === 'login' ? 'Sign in with your mobile.' : 'Get started in seconds.'}
        </h2>
        <p className="mt-2 text-sm text-[#475569] leading-relaxed m-0">
          {mode === 'login'
            ? 'Enter your mobile number to receive a one-time verification code.'
            : 'Register with your mobile number to track your enquiries and updates.'}
        </p>
      </div>

      {reason === 'session_expired' && !error && !statusMessage && (
        <div
          role="status"
          className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-[13px] font-medium text-amber-900"
        >
          Your session has expired. Please sign in again to continue.
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#08A85A]/30 bg-[#08A85A]/8 p-3.5 text-[13px] font-medium text-[#14243A]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#08A85A]" />
          <span>{statusMessage}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-[13px] font-medium text-red-800"
        >
          {error}
        </div>
      )}

      {step === 'details' ? (
        <form onSubmit={handleRequestOtp} className="space-y-4">
          {mode === 'register' && (
            <>
              <label className="block">
                <span className="block text-[13px] font-semibold text-[#14243A] mb-1.5">
                  Full Name *
                </span>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className={inputClass}
                />
              </label>

              <label className="block">
                <span className="block text-[13px] font-semibold text-[#14243A] mb-1.5">
                  Email Address <span className="font-normal text-[#64748B]">(Optional)</span>
                </span>
                <input
                  type="email"
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className={inputClass}
                />
              </label>
            </>
          )}

          <label className="block">
            <span className="block text-[13px] font-semibold text-[#14243A] mb-1.5">
              Mobile Number *
            </span>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]" />
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                maxLength={20}
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="10-digit mobile number"
                className={iconInputClass}
              />
            </div>
          </label>

          {mode === 'register' && (
            <label className="flex items-start gap-2.5 text-[13px] text-[#334155] leading-relaxed cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                required
                className="mt-1 h-4 w-4 rounded border-[#CBD5E1] accent-[#292A87]"
              />
              <span>
                I agree to the{' '}
                <Link href="/terms" className="font-semibold text-[#292A87] underline underline-offset-2">
                  Terms &amp; Conditions
                </Link>{' '}
                and{' '}
                <Link href="/privacy" className="font-semibold text-[#292A87] underline underline-offset-2">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-brand-gradient w-full h-12 rounded-xl text-[15px] inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sending OTP...
              </>
            ) : (
              <>
                Send Verification OTP <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F5F8FC] px-4 py-3 text-[13px] text-[#14243A]">
            <span>
              Mobile: <strong className="font-semibold">{mobile}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setStep('details')
                setOtp('')
                setDevelopmentOtp('')
                setTestOtp('')
                setCopiedOtp(false)
                setError('')
                setStatusMessage('')
              }}
              className="text-[#292A87] font-semibold hover:text-[#08A85A] hover:underline cursor-pointer"
            >
              Change
            </button>
          </div>

          {(testOtp || developmentOtp) && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 flex items-center justify-between gap-3">
              <div>
                <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-amber-800">
                  {testOtp ? 'TEST MODE — SMS DELIVERY DISABLED' : 'DEVELOPMENT ONLY'}
                </span>
                <p className="text-[13px] font-semibold text-[#14243A] font-mono mt-0.5 m-0">
                  {testOtp ? `TEST OTP: ${testOtp}` : `Development OTP: ${developmentOtp}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(testOtp || developmentOtp)
                  setCopiedOtp(true)
                  setTimeout(() => setCopiedOtp(false), 2000)
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#14243A] hover:border-[#292A87] cursor-pointer shrink-0"
              >
                {copiedOtp ? <Check size={13} className="text-[#08A85A]" /> : <Copy size={13} />}
                {copiedOtp ? 'Copied' : 'Copy'}
              </button>
            </div>
          )}

          <label className="block">
            <span className="block text-[13px] font-semibold text-[#14243A] mb-1.5">
              6-Digit OTP *
            </span>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]" />
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Enter 6-digit code"
                className={`${iconInputClass} font-mono tracking-[0.25em]`}
              />
            </div>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="btn-brand-gradient w-full h-12 rounded-xl text-[15px] inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Verifying...
              </>
            ) : (
              <>
                Verify &amp; Continue <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>

          <div className="flex items-center justify-between pt-1 text-[13px]">
            <span className="text-[#475569]">Didn&apos;t receive the code?</span>
            <button
              type="button"
              disabled={cooldown > 0 || loading}
              onClick={() => void handleRequestOtp()}
              className="font-semibold text-[#292A87] disabled:text-[#64748B] disabled:cursor-not-allowed hover:text-[#08A85A] hover:underline cursor-pointer"
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
            </button>
          </div>
        </form>
      )}

      <div className="mt-6 pt-5 border-t border-[#E2E8F0] flex flex-col gap-3 text-[13px] text-[#334155]">
        <div className="flex items-center justify-between gap-2">
          <span>{mode === 'login' ? 'New to SY Financial Services?' : 'Already have an account?'}</span>
          <Link
            href={mode === 'login' ? '/register' : '/login'}
            className="font-semibold text-[#292A87] hover:text-[#08A85A] transition-colors"
          >
            {mode === 'login' ? 'Create an account →' : 'Sign in →'}
          </Link>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#475569]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#08A85A]" />
          <span>No automated eligibility checks. Personal guidance at your pace.</span>
        </div>
      </div>
    </div>
  )
}

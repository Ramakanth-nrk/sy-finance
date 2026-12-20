'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { FormEvent, Suspense, useEffect, useState } from 'react'
import {
  ArrowRight,
  ClipboardCheck,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react'
import { ApiClientError, getMe, initCsrfToken, staffLogin } from '@/lib/api'
import BrandLoader from '@/components/ui/BrandLoader'

function StaffLoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const nextPath = searchParams.get('next')

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    void initCsrfToken(true)
  }, [])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')

    if (!email.trim() || !password) {
      setError('Please enter your staff email and password.')
      return
    }

    setLoading(true)
    try {
      await initCsrfToken()
      const res = await staffLogin({ email: email.trim(), password })
      console.info(`[STAFF LOGIN] Login succeeded: role=${res.user.role}`)

      let verifiedUser = res.user
      try {
        const meRes = await getMe()
        verifiedUser = meRes.user
        console.info(`[STAFF LOGIN] /auth/me verified: status=200, role=${verifiedUser.role}`)
      } catch (meErr) {
        const status = meErr instanceof ApiClientError ? meErr.status : 'unknown'
        console.warn(`[STAFF LOGIN] /auth/me verification failed after login: status=${status}`)
        setError(
          'Sign-in succeeded, but your session cookie could not be verified. Please ensure cookies are enabled for this site (third-party cookies may be blocked in Incognito or strict privacy mode) and try again.',
        )
        return
      }

      if (verifiedUser.role === 'SUPER_ADMIN') {
        const target = nextPath && nextPath.startsWith('/admin') ? nextPath : '/admin'
        console.info(`[STAFF LOGIN] Redirecting role=SUPER_ADMIN to ${target}`)
        router.replace(target)
      } else if (verifiedUser.role === 'ADVISOR') {
        const target = nextPath && nextPath.startsWith('/advisor') ? nextPath : '/advisor'
        console.info(`[STAFF LOGIN] Redirecting role=ADVISOR to ${target}`)
        router.replace(target)
      } else if (verifiedUser.role === 'CUSTOMER') {
        console.info('[STAFF LOGIN] Redirecting role=CUSTOMER to /dashboard')
        router.replace('/dashboard')
      } else {
        setError('Staff portal access is restricted to Super Admin and Advisor accounts.')
        return
      }
      router.refresh()
    } catch (err) {
      const status = err instanceof ApiClientError ? err.status : 'unknown'
      console.warn(`[STAFF LOGIN] Login failed: status=${status}`)
      if (err instanceof ApiClientError) {
        setError(err.message)
      } else {
        setError('Unable to sign in right now. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  const iconInputClass =
    'w-full h-12 pl-11 pr-4 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white focus:border-[#292A87] focus:ring-3 focus:ring-[#292A87]/10 focus:outline-none text-[15px] text-[#14243A] placeholder:text-[#64748B] transition-all'

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-[20px] p-6 sm:p-8 shadow-[0_18px_45px_rgba(20,36,58,0.08)]">
      <div className="mb-6">
        <span className="inline-block text-xs font-bold tracking-[0.1em] uppercase text-[#08A85A]">
          STAFF PORTAL
        </span>
        <h2 className="mt-2 text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#14243A] m-0">
          Staff Sign In
        </h2>
        <p className="mt-2 text-sm text-[#475569] leading-relaxed m-0">
          Sign in with your SY Financial Services staff email and password.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-[13px] font-medium text-red-800"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block">
          <span className="block text-[13px] font-semibold text-[#14243A] mb-1.5">
            Email Address *
          </span>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]" />
            <input
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className={iconInputClass}
            />
          </div>
        </label>

        <label className="block">
          <span className="block text-[13px] font-semibold text-[#14243A] mb-1.5">
            Password *
          </span>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]" />
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className={`${iconInputClass} pr-11`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#475569] hover:text-[#292A87] transition-colors cursor-pointer"
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </label>

        <button
          type="submit"
          disabled={loading}
          className="btn-brand-gradient w-full h-12 rounded-xl text-[15px] inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
        >
          {loading ? (
            <BrandLoader variant="inline" inverted message="Signing in..." />
          ) : (
            <>
              Sign In to Staff Portal <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <div className="mt-6 pt-5 border-t border-[#E2E8F0] flex items-center justify-between gap-2 text-[13px] text-[#334155]">
        <span>Looking for the customer portal?</span>
        <Link
          href="/login"
          className="font-semibold text-[#292A87] hover:text-[#08A85A] transition-colors"
        >
          Customer Login →
        </Link>
      </div>
    </div>
  )
}

export default function StaffLoginPage() {
  return (
    <main className="hero-light-bg min-h-[calc(100vh-78px)] flex items-center border-b border-[#E2E8F0]">
      <section className="mx-auto w-full max-w-[1160px] px-4 sm:px-6 py-10 sm:py-16 grid grid-cols-1 lg:grid-cols-[0.92fr_1.08fr] gap-10 lg:gap-14 items-center">
        <div>
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 border border-[#E2E8F0] shadow-xs text-xs font-semibold text-[#292A87]">
            <span className="h-2 w-2 rounded-full bg-[#08A85A]" />
            INTERNAL ACCESS
          </span>
          <h1 className="mt-4 text-3xl sm:text-5xl font-extrabold tracking-tight text-[#14243A] leading-[1.12]">
            Lead &amp; Advisory{' '}
            <span className="bg-gradient-to-r from-[#292A87] via-[#00A897] to-[#08A85A] bg-clip-text text-transparent">
              Operations.
            </span>
          </h1>
          <p className="mt-4 text-[15px] sm:text-base text-[#334155] leading-relaxed max-w-md m-0">
            Authorized Super Admins and Advisors can sign in here to review enquiries, coordinate callbacks, and track application progress.
          </p>

          <div className="mt-7 space-y-3.5">
            <div className="bg-white/90 border border-[#E2E8F0] rounded-2xl p-4 shadow-xs flex items-start gap-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#292A87]/12 to-[#08A85A]/12 text-[#292A87]">
                <ShieldCheck size={18} strokeWidth={1.85} />
              </span>
              <div>
                <p className="text-sm font-bold text-[#14243A] m-0">Role-based access control</p>
                <p className="text-[13px] text-[#475569] m-0 mt-0.5 leading-relaxed">
                  Permissions are strictly enforced for Super Admin and Advisor accounts.
                </p>
              </div>
            </div>

            <div className="bg-white/90 border border-[#E2E8F0] rounded-2xl p-4 shadow-xs flex items-start gap-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#08A85A]/12 to-[#00A897]/12 text-[#08A85A]">
                <ClipboardCheck size={18} strokeWidth={1.85} />
              </span>
              <div>
                <p className="text-sm font-bold text-[#14243A] m-0">Manual advisory workflow</p>
                <p className="text-[13px] text-[#475569] m-0 mt-0.5 leading-relaxed">
                  Manage assigned leads, schedule follow-ups, and update customer statuses.
                </p>
              </div>
            </div>
          </div>
        </div>

        <Suspense
          fallback={
            <div className="bg-white border border-[#E2E8F0] rounded-[20px] p-8 shadow-sm">
              <BrandLoader variant="section" message="Loading staff sign-in..." />
            </div>
          }
        >
          <StaffLoginForm />
        </Suspense>
      </section>
    </main>
  )
}

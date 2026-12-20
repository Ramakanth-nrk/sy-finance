import { Suspense } from 'react'
import { ShieldCheck, MessageCircle } from 'lucide-react'
import CustomerAuthForm from '@/components/customer/CustomerAuthForm'
import BrandLoader from '@/components/ui/BrandLoader'

export const metadata = {
  title: 'Customer Login',
}

export default function CustomerLoginPage() {
  return (
    <main className="hero-light-bg min-h-[calc(100vh-78px)] flex items-center border-b border-[#E2E8F0]">
      <section className="mx-auto w-full max-w-[1160px] px-4 sm:px-6 py-10 sm:py-16 grid grid-cols-1 lg:grid-cols-[0.92fr_1.08fr] gap-10 lg:gap-14 items-center">
        <div>
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 border border-[#E2E8F0] shadow-xs text-xs font-semibold text-[#292A87]">
            <span className="h-2 w-2 rounded-full bg-[#08A85A]" />
            CUSTOMER PORTAL
          </span>
          <h1 className="mt-4 text-3xl sm:text-5xl font-extrabold tracking-tight text-[#14243A] leading-[1.12]">
            Track your enquiry,{' '}
            <span className="bg-gradient-to-r from-[#292A87] via-[#00A897] to-[#08A85A] bg-clip-text text-transparent">
              clearly.
            </span>
          </h1>
          <p className="mt-4 text-[15px] sm:text-base text-[#334155] leading-relaxed max-w-md m-0">
            Sign in with your mobile number to view your submitted enquiries, status updates, and messages from our team.
          </p>
          <div className="mt-7 space-y-3.5">
            <div className="bg-white/90 border border-[#E2E8F0] rounded-2xl p-4 shadow-xs flex items-start gap-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#292A87]/12 to-[#08A85A]/12 text-[#292A87]">
                <MessageCircle size={18} strokeWidth={1.85} />
              </span>
              <div>
                <p className="text-sm font-bold text-[#14243A] m-0">Simple OTP sign-in</p>
                <p className="text-[13px] text-[#475569] m-0 mt-0.5 leading-relaxed">
                  No password to remember—verify securely with a one-time code.
                </p>
              </div>
            </div>
            <div className="bg-white/90 border border-[#E2E8F0] rounded-2xl p-4 shadow-xs flex items-start gap-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#08A85A]/12 to-[#00A897]/12 text-[#08A85A]">
                <ShieldCheck size={18} strokeWidth={1.85} />
              </span>
              <div>
                <p className="text-sm font-bold text-[#14243A] m-0">Private &amp; secure</p>
                <p className="text-[13px] text-[#475569] m-0 mt-0.5 leading-relaxed">
                  Only you can view your enquiries and profile details.
                </p>
              </div>
            </div>
          </div>
        </div>

        <Suspense
          fallback={
            <div className="bg-white border border-[#E2E8F0] rounded-[20px] p-8 shadow-sm">
              <BrandLoader variant="section" message="Loading sign-in..." />
            </div>
          }
        >
          <CustomerAuthForm mode="login" />
        </Suspense>
      </section>
    </main>
  )
}

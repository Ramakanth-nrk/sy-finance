import Link from 'next/link'
import { ArrowRight, Clock, Mail, Phone } from 'lucide-react'
import { OFFICIAL_CONTACT } from '@/lib/contact'

export default function ContactPortalCta() {
  return (
    <section className="section-cta-bg py-16 sm:py-20 border-b border-[#E2E8F0]">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
        {/* Left Card: Need help before applying? */}
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 shadow-[0_8px_28px_rgba(20,36,58,0.05)] flex flex-col justify-between gap-6">
          <div>
            <span className="inline-block text-xs font-semibold tracking-[0.1em] uppercase text-[#08A85A]">
              DIRECT SUPPORT
            </span>
            <h2 className="mt-2 text-xl sm:text-2xl font-extrabold text-[#14243A]">
              Need help before applying?
            </h2>
            <p className="mt-2 text-sm text-[#64748B] leading-relaxed m-0">
              Speak with {OFFICIAL_CONTACT.contactPerson} and our support team during business hours for guidance about the services we offer.
            </p>
          </div>

          <div className="space-y-2.5 text-xs sm:text-sm">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <a
                href={OFFICIAL_CONTACT.primaryMobileHref}
                className="inline-flex items-center gap-2 font-semibold text-[#14243A] hover:text-[#292A87] transition-colors"
              >
                <Phone size={15} className="text-[#08A85A] shrink-0" />
                <span>{OFFICIAL_CONTACT.primaryMobile}</span>
              </a>
              <a
                href={OFFICIAL_CONTACT.alternateMobileHref}
                className="inline-flex items-center gap-2 font-semibold text-[#14243A] hover:text-[#292A87] transition-colors"
              >
                <Phone size={15} className="text-[#08A85A] shrink-0" />
                <span>{OFFICIAL_CONTACT.alternateMobile}</span>
              </a>
              <a
                href={OFFICIAL_CONTACT.emailHref}
                className="inline-flex items-center gap-2 font-semibold text-[#14243A] hover:text-[#292A87] transition-colors"
              >
                <Mail size={15} className="text-[#08A85A] shrink-0" />
                <span>{OFFICIAL_CONTACT.email}</span>
              </a>
            </div>
            <div className="flex items-center gap-2 text-xs text-[#64748B]">
              <Clock size={14} className="text-[#08A85A] shrink-0" />
              <span>{OFFICIAL_CONTACT.hours}</span>
            </div>
          </div>
        </div>

        {/* Right Card: Already applied? */}
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 shadow-[0_8px_28px_rgba(20,36,58,0.05)] flex flex-col justify-between gap-6">
          <div>
            <span className="inline-block text-xs font-semibold tracking-[0.1em] uppercase text-[#292A87]">
              CUSTOMER PORTAL
            </span>
            <h2 className="mt-2 text-xl sm:text-2xl font-extrabold text-[#14243A]">
              Already applied?
            </h2>
            <p className="mt-2 text-sm text-[#64748B] leading-relaxed m-0">
              Sign in to your customer portal to track your application status and view updates.
            </p>
          </div>

          <div>
            <Link
              href="/login"
              className="btn-brand-gradient inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm shadow-sm"
            >
              Open Customer Portal <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}

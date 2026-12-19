import Link from 'next/link'
import { ArrowUpRight, Clock, Headset, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react'
import { OFFICIAL_CONTACT } from '@/lib/contact'

export default function CustomerSupportPage() {
  return (
    <div className="space-y-6 animate-fade-up">
      <div className="fintech-card p-6">
        <span className="inline-block text-[11px] font-bold uppercase tracking-[0.1em] text-[#00A878]">
          SUPPORT
        </span>
        <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#172F55] m-0">
          We&apos;re Here to Help
        </h1>
        <p className="mt-1.5 text-xs sm:text-sm text-[#64748B] m-0">
          Reach out to {OFFICIAL_CONTACT.contactPerson} and our team if you have questions about your enquiry or next steps.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="fintech-card fintech-card-hover p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-[#292D91]/12 to-[#00A878]/12 text-[#292D91]">
              <Headset size={20} />
            </span>
            <h2 className="text-base font-extrabold text-[#172F55] m-0">Personal Guidance</h2>
            <p className="text-xs sm:text-[13px] text-[#475569] leading-relaxed m-0">
              Every enquiry is handled manually by our advisors. After you submit an enquiry, our team contacts you to explain indicative requirements and next steps.
            </p>
            <div className="flex items-start gap-2 text-xs text-[#334155] pt-1">
              <MapPin size={14} className="text-[#00A878] shrink-0 mt-0.5" />
              <span>{OFFICIAL_CONTACT.fullAddress}</span>
            </div>
          </div>

          <Link
            href="/dashboard/new-enquiry"
            className="fintech-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs self-start"
          >
            Submit a new enquiry <ArrowUpRight size={14} />
          </Link>
        </div>

        <div className="fintech-card fintech-card-hover p-6 space-y-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-[#00A878]/15 to-[#00A897]/10 text-[#00A878]">
            <Clock size={20} />
          </span>
          <h2 className="text-base font-extrabold text-[#172F55] m-0">
            Direct Support &amp; Hours
          </h2>
          <p className="text-xs sm:text-[13px] text-[#475569] leading-relaxed m-0">
            {OFFICIAL_CONTACT.hours}. Follow-ups are scheduled according to your preferred contact time.
          </p>
          <div className="space-y-2 pt-2 text-xs sm:text-[13px] font-semibold text-[#172F55]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <a
                href={OFFICIAL_CONTACT.primaryMobileHref}
                className="inline-flex items-center gap-1.5 hover:text-[#00A878] transition-colors"
              >
                <Phone size={14} className="text-[#00A878]" />
                <span>{OFFICIAL_CONTACT.primaryMobile}</span>
              </a>
              <a
                href={OFFICIAL_CONTACT.alternateMobileHref}
                className="inline-flex items-center gap-1.5 hover:text-[#00A878] transition-colors"
              >
                <Phone size={14} className="text-[#00A878]" />
                <span>{OFFICIAL_CONTACT.alternateMobile}</span>
              </a>
            </div>
            <div>
              <a
                href={OFFICIAL_CONTACT.emailHref}
                className="inline-flex items-center gap-1.5 hover:text-[#00A878] transition-colors"
              >
                <Mail size={14} className="text-[#00A878]" />
                <span>{OFFICIAL_CONTACT.email}</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="fintech-card p-5 flex items-start gap-3 text-xs text-[#475569]">
        <ShieldCheck size={18} className="text-[#00A878] shrink-0 mt-0.5" />
        <p className="m-0 leading-relaxed">
          SY Financial Services is a financial services facilitator. We do not perform automated loan eligibility checks or guarantee loan approvals or credit score improvements. Banks and NBFCs independently make their own decisions.
        </p>
      </div>
    </div>
  )
}

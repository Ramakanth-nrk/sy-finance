import ContactForm from '@/components/ContactForm'
import { Clock, Mail, MapPin, Phone, ShieldCheck, UserCheck } from 'lucide-react'
import { OFFICIAL_CONTACT } from '@/lib/contact'

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string }>
}) {
  const { service = '' } = await searchParams

  return (
    <main>
      <section className="hero-light-bg border-b border-[#E2E8F0] py-10 sm:py-16">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-[0.45fr_0.55fr] gap-8 lg:gap-12 items-start">
          {/* Left Column: Intro, Office Address & Direct Support */}
          <div className="space-y-6">
            <div>
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 border border-[#E2E8F0] shadow-xs text-xs font-semibold text-[#292A87]">
                <span className="h-2 w-2 rounded-full bg-[#08A85A]" />
                LET&apos;S TALK
              </span>
              <h1 className="mt-3 text-3xl sm:text-5xl font-extrabold tracking-tight text-[#14243A] leading-[1.12]">
                Every good plan starts with a{' '}
                <span className="bg-gradient-to-r from-[#292A87] via-[#00A897] to-[#08A85A] bg-clip-text text-transparent">
                  hello.
                </span>
              </h1>
              <p className="mt-2.5 text-sm sm:text-base text-[#475569] leading-relaxed m-0">
                Tell us a little about what you&apos;re looking for. Our team will get back to you manually and help you understand the next steps.
              </p>
            </div>

            <div className="space-y-3.5">
              {/* Office Address Card */}
              <div className="bg-white/95 border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 shadow-xs flex items-start gap-3.5">
                <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#292A87]/12 to-[#08A85A]/12 text-[#292A87] grid place-items-center shrink-0">
                  <MapPin size={18} strokeWidth={1.85} />
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-[#14243A] m-0">
                    Office Address
                  </h2>
                  <p className="text-[13px] text-[#334155] m-0 mt-1.5 leading-relaxed">
                    {OFFICIAL_CONTACT.addressLines.map((line) => (
                      <span key={line} className="block">
                        {line}
                      </span>
                    ))}
                  </p>
                </div>
              </div>

              {/* Direct Support Card */}
              <div className="bg-white/95 border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-[0.08em] text-[#292A87] m-0">
                    Direct Support
                  </p>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14243A]">
                    <UserCheck size={14} className="text-[#08A85A]" />
                    {OFFICIAL_CONTACT.contactPerson}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[13px]">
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
                    className="inline-flex items-center gap-2 font-semibold text-[#14243A] hover:text-[#292A87] transition-colors sm:col-span-2"
                  >
                    <Mail size={15} className="text-[#08A85A] shrink-0" />
                    <span>{OFFICIAL_CONTACT.email}</span>
                  </a>
                </div>

                <div className="pt-2 border-t border-[#E2E8F0] flex items-center gap-2 text-xs text-[#475569]">
                  <Clock size={13} className="text-[#08A85A] shrink-0" />
                  <span>{OFFICIAL_CONTACT.hours}</span>
                </div>
              </div>

              {/* Privacy Assurance Card */}
              <div className="bg-white/95 border border-[#E2E8F0] rounded-2xl p-4 shadow-xs flex items-start gap-3.5">
                <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#08A85A]/12 to-[#00A897]/12 text-[#08A85A] grid place-items-center shrink-0">
                  <ShieldCheck size={18} strokeWidth={1.85} />
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-[#14243A] m-0">
                    Your information stays yours
                  </h2>
                  <p className="text-[13px] text-[#475569] m-0 mt-1.5 leading-relaxed">
                    We never ask for CIBIL passwords, banking PINs, or premature document uploads.
                  </p>
                </div>
              </div>
            </div>

            <p className="text-xs text-[#475569] leading-relaxed m-0">
              This enquiry is not an application for credit and does not determine eligibility or guarantee approval.
            </p>
          </div>

          {/* Right Column: Enquiry Form Card */}
          <div className="bg-white border border-[#E2E8F0] rounded-[20px] p-6 sm:p-8 shadow-[0_18px_45px_rgba(20,36,58,0.08)]">
            <div className="mb-6">
              <span className="inline-block text-xs font-semibold tracking-[0.1em] uppercase text-[#08A85A]">
                YOUR ENQUIRY
              </span>
              <h2 className="mt-1.5 text-xl sm:text-2xl font-extrabold text-[#14243A] m-0">
                How can we help?
              </h2>
              <p className="mt-2 text-xs sm:text-[13px] text-[#475569] m-0">
                Fields marked with * are required. No document uploads needed.
              </p>
            </div>
            <ContactForm initialService={service} />
          </div>
        </div>
      </section>
    </main>
  )
}

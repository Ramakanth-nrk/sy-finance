import Link from 'next/link'
import { ArrowRight, Lock, Shield, UserCheck } from 'lucide-react'

const approachCards = [
  {
    icon: UserCheck,
    title: 'Manual Review',
    description:
      'No automated loan eligibility calculators or instant approvals and rejections.',
  },
  {
    icon: Lock,
    title: 'Privacy First',
    description:
      'We handle your enquiry information responsibly and restrict access to authorised staff.',
  },
  {
    icon: Shield,
    title: 'Zero Credentials',
    description: 'We never ask for CIBIL passwords, banking PINs or OTPs.',
  },
]

export default function HumanLedGuidance() {
  return (
    <section className="section-guidance-bg py-16 sm:py-20 border-b border-[#E2E8F0]">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-[0.42fr_0.58fr] gap-10 lg:gap-12 items-center">
        <div className="space-y-4">
          <span className="inline-block text-xs font-semibold tracking-[0.1em] uppercase text-[#08A85A]">
            OUR APPROACH
          </span>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-[#14243A] leading-tight">
            Built for transparent,{' '}
            <span className="text-[#292A87]">human-led guidance</span>
          </h2>
          <p className="text-[15px] sm:text-[17px] text-[#334155] leading-relaxed m-0">
            SY Financial Services acts strictly as a facilitator — never as a lender or credit bureau. Every enquiry is reviewed by a trained advisor who guides you through the process manually.
          </p>
          <div className="pt-1">
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#292A87] hover:text-[#08A85A] transition-colors"
            >
              Request an advisor callback <ArrowRight size={16} />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
          {approachCards.map((card, idx) => {
            const Icon = card.icon
            const iconClass =
              idx === 0
                ? 'bg-[#292A87]/10 text-[#292A87]'
                : idx === 1
                  ? 'bg-[#08A85A]/10 text-[#08A85A]'
                  : 'bg-[#00A897]/12 text-[#00A897]'
            return (
              <article
                key={card.title}
                className="premium-card rounded-2xl p-5 sm:p-6 flex flex-col h-full"
              >
                <span
                  className={`w-10 h-10 rounded-xl ${iconClass} grid place-items-center mb-3.5 shrink-0`}
                >
                  <Icon size={18} strokeWidth={1.85} />
                </span>
                <h3 className="text-[15px] sm:text-base font-extrabold text-[#14243A] mb-2">
                  {card.title}
                </h3>
                <p className="text-[14px] sm:text-[14.5px] text-[#334155] leading-relaxed m-0">
                  {card.description}
                </p>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}

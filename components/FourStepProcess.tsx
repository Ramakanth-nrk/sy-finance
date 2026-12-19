import { FileEdit, ListChecks, PhoneCall, ShieldCheck } from 'lucide-react'

const processSteps = [
  {
    number: '1',
    title: 'Select Service & Checklist',
    description:
      'Browse our financial services and review the indicative document checklist for your chosen category.',
    icon: ListChecks,
    circleClass: 'bg-gradient-to-br from-[#292A87] to-[#00A897]',
  },
  {
    number: '2',
    title: 'Submit Basic Enquiry',
    description:
      'Fill in a short enquiry form without uploading files and receive your unique reference ID immediately.',
    icon: FileEdit,
    circleClass: 'bg-gradient-to-br from-[#00A897] to-[#08A85A]',
  },
  {
    number: '3',
    title: 'Advisor Calls & Guides',
    description:
      'An assigned SY advisor contacts you manually at your preferred time to confirm exact document needs.',
    icon: PhoneCall,
    circleClass: 'bg-gradient-to-br from-[#292A87] to-[#08A85A]',
  },
  {
    number: '4',
    title: 'Advisor-Assisted Progress Tracking',
    description:
      'Your advisor guides you through the next steps. Track your enquiry status and updates securely through your Customer Portal.',
    icon: ShieldCheck,
    circleClass: 'bg-gradient-to-br from-[#08A85A] to-[#00A897]',
  },
]

export default function FourStepProcess() {
  return (
    <section
      className="section-accent-bg py-16 sm:py-20 border-y border-[#E2E8F0] relative overflow-hidden"
      id="how-it-works"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 relative z-10">
        <div className="mb-6 sm:mb-8 max-w-2xl">
          <span className="inline-block text-xs font-semibold tracking-[0.1em] uppercase text-[#08A85A] mb-2">
            HOW IT WORKS
          </span>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-[#14243A] m-0">
            Simple Four-Step Process
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-[#64748B] leading-relaxed m-0">
            No automated rejections or premature document uploads. Every enquiry follows a clear, advisor-led path.
          </p>
        </div>

        <div className="relative grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Connecting line on desktop */}
          <div
            aria-hidden="true"
            className="hidden lg:block absolute top-[46px] left-[12%] right-[12%] h-px bg-gradient-to-r from-[#292A87]/25 via-[#00A897]/35 to-[#08A85A]/25 pointer-events-none"
          />

          {processSteps.map((step) => {
            const Icon = step.icon
            return (
              <article
                key={step.number}
                className="premium-card relative z-10 p-6 flex flex-col h-full"
              >
                <span
                  className={`w-11 h-11 rounded-full grid place-items-center text-white mb-5 shrink-0 shadow-sm ${step.circleClass}`}
                >
                  <Icon size={20} strokeWidth={1.9} />
                </span>

                <h3 className="text-base font-extrabold text-[#14243A] mb-2 leading-snug">
                  {step.number}. {step.title}
                </h3>

                <p className="text-xs sm:text-[13px] text-[#64748B] leading-relaxed m-0">
                  {step.description}
                </p>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}

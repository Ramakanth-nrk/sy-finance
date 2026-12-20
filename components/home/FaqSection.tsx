'use client'

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'

const FAQ_ITEMS = [
  {
    q: 'Do I need to upload documents during my initial application?',
    a: 'No. You only submit basic contact information and service details. Your advisor will contact you to confirm what is required. Any requested documents are collected separately through the advisor’s authorised process.',
  },
  {
    q: 'Does submitting an enquiry affect my CIBIL score?',
    a: 'Submitting an enquiry to SY Financial Services does not itself constitute a credit enquiry with a bureau or lender. Any subsequent credit checks, if applicable, depend on the relevant authorised process and your consent.',
  },
  {
    q: 'How do I track my application after submitting?',
    a: 'You can log in to your Customer Portal using your registered mobile number to view your application status and updates.',
  },
  {
    q: 'Does SY Financial Services guarantee loan approval?',
    a: 'No. SY Financial Services facilitates enquiries and provides guidance. Final eligibility, approval, pricing and disbursement decisions are made independently by the relevant bank or NBFC.',
  },
  {
    q: 'Can you help with errors in my CIBIL report?',
    a: 'Our advisors can help review reported discrepancies and guide you through the appropriate authorised dispute process. Corrections depend on the investigation and decision of the relevant bureau or lender.',
  },
  {
    q: 'How will an advisor contact me?',
    a: 'An advisor will review your enquiry and contact you using the details you provided, according to your preferred contact time where possible.',
  },
]

export default function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0)

  return (
    <section className="py-16 sm:py-20 bg-[#F5F8FC] border-b border-[#E2E8F0]">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-[0.4fr_0.6fr] gap-10 lg:gap-14 items-start">
        <div>
          <span className="inline-block text-xs font-semibold tracking-[0.1em] uppercase text-[#08A85A]">
            HAVE QUESTIONS?
          </span>
          <h2 className="mt-2 text-2xl sm:text-4xl font-extrabold text-[#14243A] leading-tight m-0">
            Frequently asked questions
          </h2>
          <p className="mt-3 text-[15px] sm:text-[17px] text-[#334155] leading-relaxed m-0">
            Clear answers about our manual application review and document collection process.
          </p>
        </div>

        <div className="space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx
            return (
              <div
                key={item.q}
                className={`bg-white border rounded-2xl overflow-hidden transition-all ${
                  isOpen
                    ? 'border-[#292A87]/30 shadow-[0_10px_28px_rgba(41,42,135,0.06)]'
                    : 'border-[#E2E8F0] hover:border-[#292A87]/25 shadow-xs'
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="text-[15px] sm:text-base font-bold text-[#14243A]">
                    {item.q}
                  </span>
                  <ChevronDown
                    size={17}
                    className={`text-[#00A897] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <div
                  className={`grid transition-all duration-200 ease-out ${
                    isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="overflow-hidden">
                    <p className="px-5 pb-4 text-[14px] sm:text-[15px] text-[#334155] leading-relaxed m-0 border-t border-[#E5E7EB]/60 pt-3.5">
                      {item.a}
                    </p>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

import Link from 'next/link'
import { Check, ChevronRight, Headset, ShieldCheck } from 'lucide-react'
import ServiceEnquiryForm from '@/components/ServiceEnquiryForm'

const CIBIL_REVIEW_ISSUES = [
  'Loan closed but still showing in open status',
  'Written-off loan accounts — case-by-case guidance',
  'Settled loan accounts — case-by-case guidance',
  'Incorrect loan accounts appearing on report',
  'Outstanding loans or incorrect balances',
  'Incorrect personal information',
  'Incorrect reporting of active accounts',
  'EMI paid but still showing overdue',
]

export interface ServiceDetailViewProps {
  serviceId?: string
  serviceSlug: string
  serviceName: string
  categoryName: string
  categorySlug: string
  description: string
  documents: Array<{ name: string; description?: string | null }>
  disclaimer: string
}

export default function ServiceDetailPageView({
  serviceId,
  serviceSlug,
  serviceName,
  categoryName,
  categorySlug,
  description,
  documents,
  disclaimer,
}: ServiceDetailViewProps) {
  const isCibil = categorySlug.toLowerCase().includes('cibil')
  const displayTitle =
    serviceName === 'Personal Loan' ? 'Personal Loan Assistance' : serviceName

  return (
    <main className="min-h-screen bg-[#F7F8FA] py-8 sm:py-12">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 space-y-6">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-xs text-[#687385]"
        >
          <Link href="/" className="hover:text-[#313490]">
            Home
          </Link>
          <ChevronRight size={13} />
          <Link href="/services" className="hover:text-[#313490]">
            Services
          </Link>
          <ChevronRight size={13} />
          <span>{categoryName}</span>
          <ChevronRight size={13} />
          <span className="font-semibold text-[#172033]">{serviceName}</span>
        </nav>

        {/* Two-column layout: Left ~52%, Right ~48% */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] gap-7 items-start">
          {/* LEFT COLUMN */}
          <div className="space-y-6">
            {/* Card 1: Service Introduction */}
            <section className="bg-white border border-[#E5E7EB] rounded-xl p-6 sm:p-8 space-y-5">
              <span className="inline-block px-3 py-1 rounded-full bg-[#313490]/8 text-[#313490] text-[11px] font-semibold uppercase tracking-wider">
                {categoryName}
              </span>

              <div>
                <h1 className="text-2xl sm:text-4xl font-extrabold text-[#172033] leading-tight">
                  {displayTitle}
                </h1>
                <p className="mt-3 text-sm sm:text-[15px] text-[#687385] leading-relaxed m-0">
                  {description}
                </p>
              </div>

              {isCibil && (
                <div className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-lg p-4 space-y-2.5">
                  <p className="text-xs font-bold text-[#172033] m-0">
                    Credit-Report Issues We Help You Review:
                  </p>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#687385] m-0 p-0 list-none">
                    {CIBIL_REVIEW_ISSUES.map((issue) => (
                      <li key={issue} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#00A74F] shrink-0" />
                        <span>{issue}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-[11px] text-[#687385] pt-1 m-0">
                    SY Financial Services never requests bureau passwords or OTPs and does not guarantee score improvements or entry removal. Corrections depend on bureau and lender investigation.
                  </p>
                </div>
              )}

              <div className="pt-2 border-t border-[#E5E7EB] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-semibold text-[#172033]">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-md bg-[#00A74F]/10 text-[#00A74F] grid place-items-center shrink-0">
                    <Headset size={15} />
                  </span>
                  <span>Advisor-Guided Process</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-md bg-[#313490]/10 text-[#313490] grid place-items-center shrink-0">
                    <ShieldCheck size={15} />
                  </span>
                  <span>Transparent Status Tracking</span>
                </div>
              </div>
            </section>

            {/* Card 2: Indicative Required Document Checklist */}
            <section className="bg-white border border-[#E5E7EB] rounded-xl p-6 sm:p-8 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg sm:text-xl font-extrabold text-[#172033] m-0">
                  Indicative Required Document Checklist
                </h2>
                <span className="px-2.5 py-1 rounded-full bg-[#00A74F]/10 text-[#00A74F] text-[11px] font-semibold shrink-0">
                  {documents.length} {documents.length === 1 ? 'item' : 'items'}
                </span>
              </div>

              <div className="divide-y divide-[#E5E7EB] border-t border-b border-[#E5E7EB]">
                {documents.map((doc) => (
                  <div key={doc.name} className="py-3 flex items-start gap-3">
                    <span className="mt-0.5 w-5 h-5 rounded-full bg-[#00A74F]/10 text-[#00A74F] grid place-items-center shrink-0">
                      <Check size={13} strokeWidth={2.5} />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-[#172033] m-0">{doc.name}</p>
                      {doc.description && (
                        <p className="text-xs text-[#687385] m-0 mt-0.5">{doc.description}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-xs text-[#687385] bg-[#F7F8FA] border border-[#E5E7EB] rounded-lg p-3.5 m-0 leading-relaxed">
                {disclaimer}
              </p>
            </section>
          </div>

          {/* RIGHT COLUMN: Integrated Enquiry Form */}
          <aside className="lg:sticky lg:top-24">
            <ServiceEnquiryForm
              serviceId={serviceId}
              serviceSlug={serviceSlug}
              serviceName={serviceName}
              categorySlug={categorySlug}
            />
          </aside>
        </div>
      </div>
    </main>
  )
}

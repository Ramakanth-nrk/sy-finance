import Link from 'next/link'
import {
  ArrowRight,
  Gauge,
  Headset,
  Landmark,
  ShieldCheck,
  Wallet,
} from 'lucide-react'

export interface CatalogueServiceItem {
  id?: string
  name: string
  slug: string
  shortDescription?: string
  checklists?: Array<{ documentName: string }>
}

export interface CatalogueCategoryItem {
  id?: string
  name: string
  slug: string
  description?: string | null
  services: CatalogueServiceItem[]
}

interface CategoryPresentation {
  displayTitle: string
  subtitle: string
  footerNote: string
  icon: typeof Gauge
  order: number
}

function getCategoryPresentation(slug: string, name: string): CategoryPresentation {
  const key = slug.toLowerCase()
  if (key.includes('cibil')) {
    return {
      displayTitle: 'CIBIL Assistance',
      subtitle: 'Score review & dispute guidance',
      footerNote: 'No password or OTP required.',
      icon: Gauge,
      order: 1,
    }
  }
  if (key.includes('loan')) {
    return {
      displayTitle: 'Loan Services',
      subtitle: 'Personal, Business, Home, Vehicle & Education',
      footerNote: 'Requirements vary by lender.',
      icon: Landmark,
      order: 2,
    }
  }
  if (key.includes('insurance')) {
    return {
      displayTitle: 'Insurance Services',
      subtitle: 'Health, Life & Motor enquiries',
      footerNote: 'Minimal enquiry details.',
      icon: ShieldCheck,
      order: 3,
    }
  }
  if (key.includes('consult') || key.includes('other')) {
    return {
      displayTitle: 'Financial Consultation',
      subtitle: '1-on-1 guidance & general enquiries',
      footerNote: 'Scheduled callback.',
      icon: Headset,
      order: 4,
    }
  }
  return {
    displayTitle: name,
    subtitle: 'Indicative guidance & documentation support',
    footerNote: 'Manual advisor review.',
    icon: Wallet,
    order: 99,
  }
}

function formatServiceList(services: CatalogueServiceItem[]): string {
  const names = services.map((s) => s.name)
  if (names.length === 0) return ''
  if (names.length === 1) return names[0]
  if (names.length === 2) return `${names[0]} and ${names[1]}`
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`
}

export default function ServicesCatalogue({
  categories,
}: {
  categories: CatalogueCategoryItem[]
}) {
  const sortedCategories = [...categories].sort((a, b) => {
    const orderA = getCategoryPresentation(a.slug, a.name).order
    const orderB = getCategoryPresentation(b.slug, b.name).order
    return orderA - orderB
  })

  return (
    <section className="py-16 sm:py-20 bg-white" id="services">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <div className="mb-6 sm:mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="inline-block text-xs font-semibold tracking-[0.1em] uppercase text-[#08A85A] mb-2">
              SERVICE CATALOGUE
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-[#14243A] m-0">
              Financial Services Catalogue
            </h2>
            <p className="mt-2.5 text-[15px] sm:text-base text-[#334155] max-w-2xl leading-relaxed m-0">
              Explore our core service categories and view indicative document checklists before applying.
            </p>
          </div>
          <Link
            href="/services"
            className="text-sm font-semibold text-[#292A87] hover:text-[#08A85A] inline-flex items-center gap-1.5 shrink-0 transition-colors"
          >
            View all services <ArrowRight size={15} />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {sortedCategories.map((cat) => {
            const meta = getCategoryPresentation(cat.slug, cat.name)
            const Icon = meta.icon
            const serviceCount = cat.services.length
            const primaryService = cat.services[0]
            const primaryChecklist = (primaryService?.checklists ?? [])
              .map((c) => c.documentName)
              .slice(0, 6)
            const isCibil = cat.slug.toLowerCase().includes('cibil')
            const isLoan = cat.slug.toLowerCase().includes('loan')
            const isInsurance = cat.slug.toLowerCase().includes('insurance')
            const isConsult =
              cat.slug.toLowerCase().includes('consult') ||
              cat.slug.toLowerCase().includes('other')

            return (
              <article
                key={cat.slug}
                className="premium-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between"
              >
                <div>
                  {/* Top Row: Icon + Title/Subtitle + Service Count Badge */}
                  <div className="grid grid-cols-[auto_1fr] sm:grid-cols-[auto_1fr_auto] items-start gap-x-3.5 gap-y-3">
                    <span className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#292A87]/12 via-[#00A897]/10 to-[#08A85A]/14 border border-[#292A87]/15 text-[#292A87] grid place-items-center shrink-0">
                      <Icon size={21} strokeWidth={1.85} />
                    </span>

                    <span className="justify-self-end self-center sm:col-start-3 sm:row-start-1 sm:self-start inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#08A85A]/10 text-[#08A85A] border border-[#08A85A]/20 shrink-0 whitespace-nowrap">
                      {serviceCount} {serviceCount === 1 ? 'service' : 'services'}
                    </span>

                    <div className="col-span-2 sm:col-span-1 sm:col-start-2 sm:row-start-1 min-w-0">
                      <h3 className="text-lg sm:text-xl font-extrabold text-[#14243A] leading-snug m-0">
                        {meta.displayTitle}
                      </h3>
                      <p className="text-sm text-[#475569] font-medium mt-0.5 mb-0">
                        {cat.description && !isCibil && !isLoan && !isInsurance && !isConsult
                          ? cat.description
                          : meta.subtitle}
                      </p>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="mt-4 space-y-3 text-sm sm:text-[15px] text-[#334155] leading-relaxed">
                    {isLoan && primaryService ? (
                      <p className="m-0">
                        Indicative {primaryService.name} checklist:{' '}
                        {primaryChecklist.length > 0
                          ? `${primaryChecklist.join(', ')}.`
                          : 'PAN Card, Identity Proof, Address Proof, Income documents (if applicable).'}
                      </p>
                    ) : isCibil ? (
                      <>
                        <p className="m-0">{formatServiceList(cat.services)}.</p>
                        <p className="m-0 text-[#14243A]">
                          <span className="font-semibold text-[#334155]">Indicative checklist:</span>{' '}
                          {primaryChecklist.length > 0
                            ? `${primaryChecklist.join(', ')}.`
                            : 'PAN Card, Identity Proof, existing credit report (optional).'}
                        </p>
                      </>
                    ) : isInsurance ? (
                      <p className="m-0">
                        {formatServiceList(cat.services)} with advisor-led comparison and paperwork support.
                      </p>
                    ) : (
                      <p className="m-0">
                        {formatServiceList(cat.services)} to help you structure documentation and plan your next steps with an advisor.
                      </p>
                    )}

                    {/* Direct links to active services for dynamic checklist inspection */}
                    <div className="flex flex-wrap gap-2 pt-1">
                      {cat.services.map((svc) => (
                        <Link
                          key={svc.slug}
                          href={`/services/${cat.slug}/${svc.slug}`}
                          className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#F5F8FC] border border-[#E2E8F0] text-xs sm:text-[13px] font-semibold text-[#292A87] hover:border-[#08A85A]/40 hover:text-[#08A85A] transition-colors"
                        >
                          {svc.name}
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Footer Row */}
                <div className="mt-5 pt-4 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2.5">
                  <span className="text-[13px] sm:text-sm font-semibold text-[#00916E]">
                    {meta.footerNote}
                  </span>

                  <Link
                    href={
                      primaryService
                        ? `/services/${cat.slug}/${primaryService.slug}`
                        : '/services'
                    }
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-[#292A87] hover:text-[#08A85A] transition-colors shrink-0"
                  >
                    Apply Now <ArrowRight size={15} />
                  </Link>
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}

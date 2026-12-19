import Link from 'next/link'
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
} from 'lucide-react'
import FourStepProcess from '@/components/FourStepProcess'
import HeroApplicationForm, { HeroServiceOption } from '@/components/HeroApplicationForm'
import ContactPortalCta from '@/components/home/ContactPortalCta'
import FaqSection from '@/components/home/FaqSection'
import HumanLedGuidance from '@/components/home/HumanLedGuidance'
import IndicativeChecklistsSection from '@/components/home/IndicativeChecklistsSection'
import ServicesCatalogue, { CatalogueCategoryItem } from '@/components/ServicesCatalogue'
import { getPublicServices } from '@/lib/api'
import { categories as staticCategories, services as staticServices } from '@/lib/services'

export const dynamic = 'force-dynamic'

export default async function Home() {
  let categoryCards: CatalogueCategoryItem[] = []

  try {
    const res = await getPublicServices()
    categoryCards = res.categories
      .filter((c) => c.services.length > 0)
      .map((cat) => ({
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        description: cat.description ?? '',
        services: cat.services.map((s) => ({
          id: s.id,
          name: s.name,
          slug: s.slug,
          shortDescription: s.shortDescription,
          checklists: s.checklists,
        })),
      }))
  } catch {
    categoryCards = staticCategories.map((cat) => ({
      name: cat,
      slug: cat.toLowerCase().replaceAll(' ', '-'),
      description: '',
      services: staticServices
        .filter((s) => s.category === cat)
        .map((s) => ({
          name: s.title,
          slug: s.slug,
          shortDescription: s.description,
          checklists: s.documents.map((d) => ({ documentName: d })),
        })),
    }))
  }

  const heroServices: HeroServiceOption[] = categoryCards.flatMap((cat) =>
    cat.services.map((s) => ({ id: s.id, name: s.name, slug: s.slug })),
  )

  return (
    <main>
      {/* Hero Section */}
      <section className="hero-light-bg relative overflow-hidden border-b border-[#E2E8F0]">
        {/* Subtle abstract geometric financial-growth decoration */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-[420px] w-[420px] rounded-full bg-gradient-to-br from-[#292A87]/8 via-[#00A897]/8 to-transparent blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-[360px] w-[360px] rounded-full bg-gradient-to-tr from-[#08A85A]/10 via-[#292A87]/5 to-transparent blur-3xl"
        />
        <svg
          aria-hidden="true"
          viewBox="0 0 600 400"
          fill="none"
          className="pointer-events-none absolute right-0 bottom-0 w-[460px] max-w-full opacity-[0.16] text-[#292A87]"
        >
          <path
            d="M40 330 L165 255 L265 285 L395 165 L540 95"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray="6 6"
          />
          <circle cx="165" cy="255" r="5" fill="#08A85A" />
          <circle cx="265" cy="285" r="5" fill="#292A87" />
          <circle cx="395" cy="165" r="6" fill="#00A897" />
          <circle cx="540" cy="95" r="6" fill="#08A85A" />
        </svg>

        <div className="relative z-10 mx-auto max-w-[1200px] px-4 sm:px-6 pt-7 pb-10 sm:py-16 lg:py-[72px] grid grid-cols-1 lg:grid-cols-[1.06fr_0.94fr] gap-7 sm:gap-10 lg:gap-12 items-center">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-full bg-white/90 border border-[#E2E8F0] shadow-xs text-[11px] sm:text-xs font-semibold text-[#292A87]">
              <span className="h-2 w-2 rounded-full bg-[#08A85A]" />
              Human-Guided Financial Assistance
            </span>

            <h1 className="mt-3.5 sm:mt-5 text-[28px] sm:text-5xl lg:text-[52px] font-extrabold tracking-tight text-[#14243A] leading-[1.14] sm:leading-[1.1]">
              Your Financial Journey,{' '}
              <span className="bg-gradient-to-r from-[#292A87] via-[#00A897] to-[#08A85A] bg-clip-text text-transparent">
                Made Simpler.
              </span>
            </h1>

            <p className="mt-3 sm:mt-5 text-[14.5px] sm:text-[17px] text-[#64748B] leading-relaxed max-w-xl">
              SY Financial Services helps you explore loans, CIBIL guidance, insurance enquiries, and financial consultation with clear checklists and dedicated advisor support.
            </p>

            <div className="mt-5 sm:mt-7 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3.5">
              <Link
                href="/services"
                className="btn-brand-gradient inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3.5 sm:px-6 py-2.5 sm:py-3 rounded-xl text-[13px] sm:text-sm whitespace-nowrap"
              >
                Explore Services <ArrowUpRight size={15} className="shrink-0" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3.5 sm:px-6 py-2.5 sm:py-3 rounded-xl text-[13px] sm:text-sm font-semibold text-[#14243A] bg-white hover:bg-[#F5F8FC] border border-[#E2E8F0] hover:border-[#292A87]/40 shadow-xs transition-all whitespace-nowrap"
              >
                Submit Enquiry <ArrowRight size={15} className="shrink-0" />
              </Link>
            </div>

            <div className="mt-5 sm:mt-8 pt-4 sm:pt-6 border-t border-[#E2E8F0] flex flex-wrap gap-x-4 gap-y-2 sm:grid sm:grid-cols-3 sm:gap-3 text-[11.5px] sm:text-xs font-medium text-[#14243A]">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <CheckCircle2 size={15} className="text-[#08A85A] shrink-0" />
                <span>Clear Document Checklists</span>
              </div>
              <div className="flex items-center gap-1.5 sm:gap-2">
                <CheckCircle2 size={15} className="text-[#08A85A] shrink-0" />
                <span>Dedicated Advisor Callback</span>
              </div>
              <div className="flex items-center gap-1.5 sm:gap-2">
                <CheckCircle2 size={15} className="text-[#08A85A] shrink-0" />
                <span>No Initial Document Uploads Needed</span>
              </div>
            </div>
          </div>

          <div className="animate-fade-up" style={{ animationDelay: '90ms' }}>
            <HeroApplicationForm services={heroServices} />
          </div>
        </div>
      </section>

      {/* Financial Services Catalogue */}
      <ServicesCatalogue categories={categoryCards} />

      {/* Simple Four-Step Process */}
      <FourStepProcess />

      {/* Section 1: Built for Transparent, Human-Led Guidance */}
      <HumanLedGuidance />

      {/* Section 2: Indicative Document Checklists */}
      <IndicativeChecklistsSection categories={categoryCards} />

      {/* Section 3: Frequently Asked Questions */}
      <FaqSection />

      {/* Section 4: Contact & Customer Portal CTA */}
      <ContactPortalCta />
    </main>
  )
}

import Link from 'next/link'
import { ArrowRight, ArrowUpRight, CheckCircle2 } from 'lucide-react'
import { ServiceCard, ServiceCardItem } from '@/components/ServiceGrid'
import { getPublicServices } from '@/lib/api'
import { categories as staticCategories, services as staticServices } from '@/lib/services'

export const dynamic = 'force-dynamic'

export default async function ServicesPage() {
  let categoryList: Array<{
    name: string
    slug: string
    description?: string | null
    services: ServiceCardItem[]
  }> = []

  try {
    const res = await getPublicServices()
    categoryList = res.categories
      .filter((c) => c.services.length > 0)
      .map((cat) => ({
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        services: cat.services.map((svc) => ({
          title: svc.name,
          slug: svc.slug,
          category: cat.name,
          categorySlug: cat.slug,
          description: svc.shortDescription,
          icon: svc.icon,
          checklists: svc.checklists?.map((c) => c.documentName) ?? [],
        })),
      }))
  } catch {
    categoryList = staticCategories.map((cat) => ({
      name: cat,
      slug: cat.toLowerCase().replaceAll(' ', '-'),
      description: null,
      services: staticServices
        .filter((s) => s.category === cat)
        .map((s) => ({
          ...s,
          checklists: s.documents ?? [],
        })),
    }))
  }

  return (
    <main>
      {/* Hero Banner */}
      <section className="hero-light-bg border-b border-[#E2E8F0]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-12 sm:py-16">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 border border-[#E2E8F0] shadow-xs text-xs font-semibold text-[#292A87]">
            <span className="h-2 w-2 rounded-full bg-[#08A85A]" />
            OUR SERVICES
          </span>

          <div className="mt-5 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#14243A] leading-[1.1]">
                Financial Services{' '}
                <span className="bg-gradient-to-r from-[#292A87] via-[#00A897] to-[#08A85A] bg-clip-text text-transparent">
                  Designed Around Your Needs
                </span>
              </h1>
              <p className="mt-4 text-[15px] sm:text-[17px] text-[#334155] leading-relaxed m-0">
                Explore our services, preview indicative document checklists, and submit an enquiry without uploading documents upfront. Our advisor will guide you through the next steps.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/contact"
                className="btn-brand-gradient inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm whitespace-nowrap"
              >
                Talk to an Advisor <ArrowUpRight size={15} />
              </Link>
            </div>
          </div>

          {categoryList.length > 0 && (
            <div className="mt-8 flex flex-wrap items-center gap-2">
              {categoryList.map((cat) => (
                <a
                  key={cat.slug}
                  href={`#cat-${cat.slug}`}
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#E2E8F0] text-xs font-semibold text-[#14243A] hover:border-[#292A87]/40 hover:text-[#292A87] shadow-xs transition-colors"
                >
                  <span>{cat.name}</span>
                  <span className="px-1.5 py-0.5 rounded-full bg-[#08A85A]/10 text-[#08A85A] text-[10px] font-bold">
                    {cat.services.length}
                  </span>
                </a>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Category Grids */}
      {categoryList.map((category, idx) => (
        <section
          key={category.slug}
          id={`cat-${category.slug}`}
          className={`py-12 sm:py-16 border-b border-[#E2E8F0] ${
            idx % 2 === 0 ? 'bg-white' : 'bg-[#F5F8FC]'
          }`}
        >
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
            <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <span className="inline-block text-xs font-semibold tracking-[0.1em] uppercase text-[#08A85A] mb-1.5">
                  {category.name}
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#14243A] m-0">
                  {category.name}
                </h2>
                {category.description && (
                  <p className="mt-2 text-[15px] sm:text-base text-[#334155] max-w-2xl leading-relaxed m-0">
                    {category.description}
                  </p>
                )}
              </div>

              <span className="inline-flex items-center self-start sm:self-auto px-3 py-1 rounded-full text-xs font-semibold bg-[#08A85A]/10 text-[#08A85A] border border-[#08A85A]/20">
                {category.services.length}{' '}
                {category.services.length === 1 ? 'service' : 'services'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {category.services.map((service, index) => (
                <ServiceCard key={service.slug} service={service} index={index} />
              ))}
            </div>
          </div>
        </section>
      ))}

      {/* Indicative Disclaimer */}
      <section className="py-10 bg-white">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="bg-[#F5F8FC] border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 size={18} className="text-[#08A85A] mt-0.5 shrink-0" />
              <p className="text-[13.5px] sm:text-[15px] text-[#334155] leading-relaxed m-0">
                Service and document information is indicative only. Requirements vary by financial institution and individual enquiry. SY Financial Services operates as a facilitator.
              </p>
            </div>
            <Link
              href="/contact"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#292A87] hover:text-[#08A85A] whitespace-nowrap shrink-0 transition-colors"
            >
              Need guidance? Contact us <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}

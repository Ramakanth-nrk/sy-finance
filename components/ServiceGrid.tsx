import Link from 'next/link'
import {
  ArrowRight,
  BriefcaseBusiness,
  CarFront,
  ChartNoAxesCombined,
  CircleHelp,
  FileText,
  GraduationCap,
  HeartPulse,
  House,
  LifeBuoy,
  MessageCircle,
  ShieldCheck,
  UsersRound,
  Wallet,
} from 'lucide-react'
import { services as staticServices } from '@/lib/services'

const iconMap: Record<string, typeof Wallet> = {
  wallet: Wallet,
  briefcase: BriefcaseBusiness,
  house: House,
  car: CarFront,
  'graduation-cap': GraduationCap,
  chart: ChartNoAxesCombined,
  file: FileText,
  shield: ShieldCheck,
  message: MessageCircle,
  heart: HeartPulse,
  life: LifeBuoy,
  users: UsersRound,
  help: CircleHelp,
}

export interface ServiceCardItem {
  title: string
  slug: string
  category: string
  categorySlug?: string
  description: string
  icon?: string | null
  checklists?: string[]
}

export function ServiceCard({ service }: { service: ServiceCardItem; index?: number }) {
  const Icon = (service.icon && iconMap[service.icon]) || Wallet
  const catSlug =
    service.categorySlug || service.category.toLowerCase().replaceAll(' ', '-')
  const checklistPreview = (service.checklists ?? []).slice(0, 3)

  return (
    <article className="premium-card p-6 flex flex-col justify-between h-full">
      <div>
        <div className="flex items-start justify-between gap-3">
          <span className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#292A87]/12 via-[#00A897]/10 to-[#08A85A]/14 border border-[#292A87]/15 text-[#292A87] grid place-items-center shrink-0">
            <Icon size={21} strokeWidth={1.85} />
          </span>
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#08A85A]/10 text-[#08A85A] border border-[#08A85A]/20 shrink-0 whitespace-nowrap">
            {service.category}
          </span>
        </div>

        <h3 className="mt-4 text-[17px] sm:text-[19px] font-extrabold text-[#14243A] leading-snug">
          {service.title}
        </h3>
        <p className="mt-2.5 text-[14px] sm:text-[15px] text-[#334155] leading-relaxed m-0">
          {service.description}
        </p>

        {checklistPreview.length > 0 && (
          <p className="mt-3.5 text-[13px] sm:text-[13.5px] text-[#334155] leading-relaxed m-0">
            <span className="font-semibold text-[#14243A]">Indicative checklist:</span>{' '}
            {checklistPreview.join(', ')}
            {(service.checklists?.length ?? 0) > 3 ? ', and more' : '.'}
          </p>
        )}
      </div>

      <div className="mt-5 pt-4 border-t border-[#E2E8F0] flex items-center justify-between gap-3">
        <span className="text-xs sm:text-[13px] font-medium text-[#475569]">
          No initial uploads
        </span>
        <Link
          href={`/services/${catSlug}/${service.slug}`}
          className="inline-flex items-center gap-1.5 text-[13.5px] sm:text-sm font-semibold text-[#292A87] hover:text-[#08A85A] transition-colors shrink-0"
        >
          Apply Now <ArrowRight size={14} />
        </Link>
      </div>
    </article>
  )
}

export default function ServiceGrid({
  limit,
  items,
}: {
  limit?: number
  items?: ServiceCardItem[]
}) {
  const source: ServiceCardItem[] = items ?? staticServices
  const list = limit ? source.slice(0, limit) : source
  return (
    <div className="services-grid">
      {list.map((service, index) => (
        <ServiceCard key={service.slug} service={service} index={index} />
      ))}
    </div>
  )
}

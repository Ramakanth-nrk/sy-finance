import { CheckCircle2, Clock, FileText } from 'lucide-react'

interface DashboardStatsProps {
  totalApplications: number
  activeApplications: number
  completedApplications: number
}

export default function DashboardStats({
  totalApplications,
  activeApplications,
  completedApplications,
}: DashboardStatsProps) {
  const cards = [
    {
      label: 'Total Applications',
      sublabel: 'All submitted enquiries',
      value: totalApplications,
      icon: FileText,
      iconBg: 'bg-gradient-to-br from-[#292D91]/12 to-[#172F55]/10 text-[#292D91]',
    },
    {
      label: 'Active Applications',
      sublabel: 'In advisor review',
      value: activeApplications,
      icon: Clock,
      iconBg: 'bg-gradient-to-br from-[#00A878]/15 to-[#00A897]/10 text-[#00A878]',
    },
    {
      label: 'Completed Applications',
      sublabel: 'Closed or fulfilled',
      value: completedApplications,
      icon: CheckCircle2,
      iconBg: 'bg-gradient-to-br from-emerald-500/15 to-[#00A878]/10 text-emerald-700',
    },
  ]

  return (
    <div className="flex overflow-x-auto gap-3.5 pb-1 snap-x snap-mandatory sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:pb-0">
      {cards.map((card) => {
        const Icon = card.icon
        return (
          <div
            key={card.label}
            className="fintech-card fintech-card-hover min-w-[215px] sm:min-w-0 snap-start p-5 flex items-center justify-between gap-4 shrink-0 sm:shrink"
          >
            <div>
              <p className="text-xs font-semibold text-[#64748B] m-0">{card.label}</p>
              <p className="mt-1.5 text-3xl font-extrabold tracking-tight text-[#172F55] m-0">
                {card.value}
              </p>
              <p className="mt-1 text-[11px] text-[#64748B] m-0">{card.sublabel}</p>
            </div>
            <span
              className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${card.iconBg}`}
            >
              <Icon size={21} strokeWidth={1.9} />
            </span>
          </div>
        )
      })}
    </div>
  )
}

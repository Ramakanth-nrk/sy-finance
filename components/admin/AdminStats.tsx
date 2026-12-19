import {
  CheckCircle2,
  Clock,
  FileClock,
  FileText,
  PhoneCall,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { AdminDashboardStats } from '@/lib/api'

export default function AdminStats({ stats }: { stats: AdminDashboardStats }) {
  const cards = [
    {
      label: 'Total Applications',
      value: stats.totalApplications,
      icon: FileText,
      iconBg: 'bg-indigo-50 text-[#292A87]',
    },
    {
      label: 'New Applications',
      value: stats.newApplications,
      icon: Sparkles,
      iconBg: 'bg-emerald-50 text-[#00A878]',
    },
    {
      label: 'Pending Callbacks',
      value: stats.pendingCallbacks,
      icon: Clock,
      iconBg: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Contacted Customers',
      value: stats.contactedCustomers,
      icon: PhoneCall,
      iconBg: 'bg-sky-50 text-sky-600',
    },
    {
      label: 'Documents Pending',
      value: stats.documentsPending,
      icon: FileClock,
      iconBg: 'bg-orange-50 text-orange-600',
    },
    {
      label: 'In Progress',
      value: stats.inProgress,
      icon: TrendingUp,
      iconBg: 'bg-teal-50 text-teal-600',
    },
    {
      label: 'Completed',
      value: stats.completed,
      icon: CheckCircle2,
      iconBg: 'bg-emerald-50 text-emerald-600',
    },
  ]

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
      {cards.map((card) => {
        const Icon = card.icon
        return (
          <div
            key={card.label}
            className="fintech-card fintech-card-hover p-6 flex items-center justify-between gap-4"
          >
            <div>
              <p className="text-sm font-semibold text-slate-600">{card.label}</p>
              <p className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#14243A]">
                {card.value}
              </p>
            </div>
            <span
              className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${card.iconBg}`}
            >
              <Icon size={22} />
            </span>
          </div>
        )
      })}
    </div>
  )
}

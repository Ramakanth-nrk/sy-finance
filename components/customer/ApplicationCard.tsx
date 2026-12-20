import Link from 'next/link'
import { ArrowRight, Calendar } from 'lucide-react'
import { CustomerApplicationSummary } from '@/lib/api'
import { formatDate, getStatusMeta } from './statusUtils'

export default function ApplicationCard({
  application,
}: {
  application: CustomerApplicationSummary
}) {
  const statusMeta = getStatusMeta(application.currentStatus)

  return (
    <div className="fintech-card fintech-card-hover p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-xs font-bold text-[#292D91] bg-[#292D91]/8 px-2.5 py-0.5 rounded-full">
            {application.referenceId}
          </span>
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusMeta.badgeClass}`}
          >
            {statusMeta.label}
          </span>
        </div>

        <h3 className="text-base font-extrabold text-[#172F55] m-0 pt-0.5 truncate">
          {application.service.name}
        </h3>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B]">
          <span className="font-medium text-[#475569]">{application.service.category.name}</span>
          <span className="inline-flex items-center gap-1.5">
            <Calendar size={13} className="text-[#00A878]" />
            Submitted {formatDate(application.createdAt)}
          </span>
        </div>
      </div>

      <Link
        href={`/dashboard/applications/${application.id}`}
        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] text-xs font-semibold text-[#172F55] hover:border-[#292D91] hover:bg-[#292D91] hover:!text-white transition-all w-full sm:w-auto shrink-0"
      >
        View Details <ArrowRight size={14} />
      </Link>
    </div>
  )
}

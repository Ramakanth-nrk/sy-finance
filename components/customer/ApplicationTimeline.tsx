import { CheckCircle2, Clock } from 'lucide-react'
import { ApplicationStatus } from '@/lib/api'
import { formatDateTime, getStatusMeta } from './statusUtils'

interface TimelineEntry {
  id: string
  fromStatus: ApplicationStatus | null
  toStatus: ApplicationStatus
  remarks: string | null
  createdAt: string
}

export default function ApplicationTimeline({
  entries,
}: {
  entries: TimelineEntry[]
}) {
  if (entries.length === 0) {
    return (
      <div className="border border-[#E2E8ED] bg-[#F5F7FA] p-5 text-xs text-[#66798B]">
        Your enquiry has been recorded. Status updates will appear here as our team follows up.
      </div>
    )
  }

  return (
    <ol className="relative border-l border-[#E2E8ED] ml-3 space-y-6">
      {entries.map((entry, idx) => {
        const meta = getStatusMeta(entry.toStatus)
        const isLatest = idx === entries.length - 1
        return (
          <li key={entry.id} className="pl-6 relative">
            <span
              className={`absolute -left-[11px] top-0.5 grid h-5 w-5 place-items-center rounded-full border ${
                isLatest
                  ? 'bg-[#00A897] border-[#00A897] text-white'
                  : 'bg-white border-[#E2E8ED] text-[#66798B]'
              }`}
            >
              {isLatest ? <CheckCircle2 size={12} /> : <Clock size={11} />}
            </span>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#082B51]">{meta.label}</span>
              <span className="text-[11px] font-mono text-[#66798B]">
                {formatDateTime(entry.createdAt)}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#66798B]">
              {entry.remarks || meta.description}
            </p>
          </li>
        )
      })}
    </ol>
  )
}

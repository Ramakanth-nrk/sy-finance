import Link from 'next/link'
import { StaffApplicationRow } from '@/lib/api'
import { formatDate, getStatusMeta } from '@/components/customer/statusUtils'

interface ApplicationTableProps {
  applications: StaffApplicationRow[]
  emptyMessage?: string
  detailBasePath?: string
}

export default function ApplicationTable({
  applications,
  emptyMessage = 'No applications found matching the selected criteria.',
  detailBasePath = '/admin/applications',
}: ApplicationTableProps) {
  if (applications.length === 0) {
    return (
      <div className="fintech-card p-12 text-center text-sm font-medium text-slate-600">
        {emptyMessage}
      </div>
    )
  }

  return (
    <div className="fintech-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-bold uppercase tracking-wider text-slate-600">
              <th className="py-3.5 px-5">Reference ID</th>
              <th className="py-3.5 px-5">Customer</th>
              <th className="py-3.5 px-5">Service</th>
              <th className="py-3.5 px-5">Submitted</th>
              <th className="py-3.5 px-5">Assigned Advisor</th>
              <th className="py-3.5 px-5">Status</th>
              <th className="py-3.5 px-5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {applications.map((app) => {
              const meta = getStatusMeta(app.currentStatus)
              const assignedAdvisor = app.assignments?.[0]?.advisor?.fullName
              return (
                <tr key={app.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-4 px-5 font-mono font-bold text-[#00916E] whitespace-nowrap">
                    {app.referenceId}
                  </td>
                  <td className="py-4 px-5">
                    <p className="font-semibold text-[#14243A]">{app.customer.user.fullName}</p>
                    <p className="text-[13px] font-mono text-slate-600 mt-0.5">{app.customer.user.mobile}</p>
                  </td>
                  <td className="py-4 px-5">
                    <p className="text-[#14243A] font-semibold">{app.service.name}</p>
                    <p className="text-[13px] text-slate-600 mt-0.5">{app.service.category.name}</p>
                  </td>
                  <td className="py-4 px-5 text-slate-600 whitespace-nowrap">
                    {formatDate(app.createdAt)}
                  </td>
                  <td className="py-4 px-5 text-[#14243A] font-medium">
                    {assignedAdvisor || <span className="text-slate-500 font-normal">Unassigned</span>}
                  </td>
                  <td className="py-4 px-5 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                  </td>
                  <td className="py-4 px-5 text-right whitespace-nowrap">
                    <Link
                      href={`${detailBasePath}/${app.id}`}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-slate-100 text-sm font-semibold text-[#14243A] hover:bg-[#292A87] hover:!text-white transition-all"
                    >
                      Manage →
                    </Link>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

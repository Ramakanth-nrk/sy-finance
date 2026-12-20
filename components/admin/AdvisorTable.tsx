'use client'

import Link from 'next/link'
import { AdminAdvisorRow } from '@/lib/api'

interface AdvisorTableProps {
  advisors: AdminAdvisorRow[]
  onToggleStatus: (id: string, nextActive: boolean) => Promise<void>
  busyId?: string | null
}

export default function AdvisorTable({
  advisors,
  onToggleStatus,
  busyId,
}: AdvisorTableProps) {
  if (advisors.length === 0) {
    return (
      <div className="fintech-card p-12 text-center text-sm font-medium text-slate-600">
        No advisors found. Create your first advisor to begin assigning enquiries.
      </div>
    )
  }

  return (
    <div className="fintech-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-bold uppercase tracking-wider text-slate-600">
              <th className="py-3.5 px-5">Advisor</th>
              <th className="py-3.5 px-5">Contact</th>
              <th className="py-3.5 px-5">Permitted Services</th>
              <th className="py-3.5 px-5">Assigned Cases</th>
              <th className="py-3.5 px-5">Status</th>
              <th className="py-3.5 px-5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {advisors.map((advisor) => {
              const perms = advisor.advisorProfile?.servicePermissions ?? []
              return (
                <tr key={advisor.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-4 px-5">
                    <p className="font-semibold text-[#14243A]">{advisor.fullName}</p>
                    <p className="text-[13px] text-slate-600 mt-0.5">
                      {advisor.advisorProfile?.designation || 'Financial Advisor'}
                      {advisor.advisorProfile?.employeeCode
                        ? ` · ${advisor.advisorProfile.employeeCode}`
                        : ''}
                    </p>
                  </td>
                  <td className="py-4 px-5">
                    <p className="text-[#14243A] font-medium">{advisor.email}</p>
                    <p className="text-[13px] font-mono text-slate-600 mt-0.5">{advisor.mobile}</p>
                  </td>
                  <td className="py-4 px-5">
                    {perms.length === 0 ? (
                      <span className="text-slate-500">None assigned</span>
                    ) : (
                      <span className="font-medium text-[#14243A]">
                        {perms.length} service{perms.length === 1 ? '' : 's'}
                      </span>
                    )}
                  </td>
                  <td className="py-4 px-5 font-bold text-[#14243A]">
                    {advisor._count.advisorAssignments}
                  </td>
                  <td className="py-4 px-5 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${
                        advisor.isActive
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {advisor.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="py-4 px-5 text-right whitespace-nowrap space-x-2">
                    <button
                      type="button"
                      disabled={busyId === advisor.id}
                      onClick={() => void onToggleStatus(advisor.id, !advisor.isActive)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-[#14243A] disabled:opacity-50 cursor-pointer transition-colors"
                    >
                      {advisor.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                    <Link
                      href={`/admin/advisors/${advisor.id}`}
                      className="inline-flex items-center px-3.5 py-1.5 rounded-xl bg-slate-100 text-xs font-semibold text-[#14243A] hover:bg-[#00A878] hover:!text-white transition-all"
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

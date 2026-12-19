'use client'

import { useEffect, useState } from 'react'
import { Loader2, ShieldCheck } from 'lucide-react'
import { getAdminReports } from '@/lib/api'
import { formatDateTime } from '@/components/customer/statusUtils'

type ReportsPayload = Awaited<ReturnType<typeof getAdminReports>>

export default function AdminReportsPage() {
  const [data, setData] = useState<ReportsPayload | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    void getAdminReports()
      .then((res) => setData(res))
      .finally(() => setLoading(false))
  }, [])

  if (loading || !data) {
    return (
      <div className="fintech-card p-12 flex items-center justify-center gap-3 text-sm font-medium text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-[#00A878]" />
        Loading reports &amp; audit logs...
      </div>
    )
  }

  const cards = [
    { label: 'Total Customers', value: data.summary.totalCustomers },
    { label: 'Active Advisors', value: data.summary.activeAdvisors },
    { label: 'Total Enquiries', value: data.summary.totalApplications },
    { label: 'External Collections Recorded', value: data.summary.externalCollectedCount },
  ]

  return (
    <div className="space-y-8">
      <div className="fintech-card p-6 sm:p-7">
        <span className="text-xs font-bold tracking-[0.14em] uppercase text-[#00916E]">
          REPORTS &amp; AUDIT LOGS
        </span>
        <h1 className="mt-1.5 text-2xl sm:text-[32px] font-extrabold tracking-tight text-[#14243A]">
          Platform Reports &amp; Audit Trail
        </h1>
        <p className="mt-1.5 text-sm sm:text-base text-slate-600">
          Operational summary and security audit logs for sensitive platform actions.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {cards.map((c) => (
          <div key={c.label} className="fintech-card fintech-card-hover p-6">
            <p className="text-sm font-semibold text-slate-600">{c.label}</p>
            <p className="mt-2 text-3xl sm:text-4xl font-extrabold text-[#14243A]">{c.value}</p>
          </div>
        ))}
      </div>

      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <ShieldCheck size={20} className="text-[#00A878]" />
          <h2 className="text-xl font-bold text-[#14243A]">Recent Security &amp; Activity Audit Logs</h2>
        </div>
        <div className="fintech-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <th className="py-3.5 px-5">Timestamp</th>
                  <th className="py-3.5 px-5">Action</th>
                  <th className="py-3.5 px-5">Entity</th>
                  <th className="py-3.5 px-5">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-slate-600">
                      No audit log entries recorded yet.
                    </td>
                  </tr>
                ) : (
                  data.auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-5 font-mono text-slate-600 whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="py-3.5 px-5 font-mono font-bold text-[#14243A]">
                        {log.action}
                      </td>
                      <td className="py-3.5 px-5 text-slate-600">{log.entityType}</td>
                      <td className="py-3.5 px-5 text-[#14243A] font-medium">
                        {log.actor ? `${log.actor.fullName} (${log.actor.role})` : 'Public / System'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  )
}

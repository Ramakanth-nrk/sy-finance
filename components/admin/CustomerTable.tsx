import Link from 'next/link'
import { AdminCustomerRow } from '@/lib/api'
import { formatDate } from '@/components/customer/statusUtils'

export default function CustomerTable({ customers }: { customers: AdminCustomerRow[] }) {
  if (customers.length === 0) {
    return (
      <div className="fintech-card p-12 text-center text-sm font-medium text-slate-600">
        No customers found matching your search or filter.
      </div>
    )
  }

  return (
    <div className="fintech-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-bold uppercase tracking-wider text-slate-600">
              <th className="py-3.5 px-5">Customer Name</th>
              <th className="py-3.5 px-5">Mobile</th>
              <th className="py-3.5 px-5">Email</th>
              <th className="py-3.5 px-5">Registered</th>
              <th className="py-3.5 px-5">Applications</th>
              <th className="py-3.5 px-5">Status</th>
              <th className="py-3.5 px-5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {customers.map((customer) => {
              const totalApps = customer.customerProfile?._count.applications ?? 0
              const latestApp = customer.customerProfile?.applications?.[0]
              return (
                <tr key={customer.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-4 px-5 font-semibold text-[#14243A]">
                    {customer.fullName}
                  </td>
                  <td className="py-4 px-5 font-mono text-[#14243A] whitespace-nowrap">
                    {customer.mobile}
                  </td>
                  <td className="py-4 px-5 text-slate-600">
                    {customer.email || '—'}
                  </td>
                  <td className="py-4 px-5 text-slate-600 whitespace-nowrap">
                    {formatDate(customer.createdAt)}
                  </td>
                  <td className="py-4 px-5">
                    <span className="font-bold text-[#14243A]">{totalApps}</span>
                    {latestApp && (
                      <span className="block text-[13px] text-slate-600 mt-0.5">
                        Last: {latestApp.referenceId}
                      </span>
                    )}
                  </td>
                  <td className="py-4 px-5 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${
                        customer.isActive
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {customer.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="py-4 px-5 text-right whitespace-nowrap">
                    <Link
                      href={`/admin/customers/${customer.id}`}
                      className="inline-flex items-center px-3.5 py-1.5 rounded-xl bg-slate-100 text-xs font-semibold text-[#14243A] hover:bg-[#292A87] hover:!text-white transition-all"
                    >
                      Details →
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

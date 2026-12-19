'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { ApiClientError, getAdminCustomerDetail } from '@/lib/api'
import { formatDate, getStatusMeta } from '@/components/customer/statusUtils'

type CustomerDetail = Awaited<ReturnType<typeof getAdminCustomerDetail>>['customer']

export default function AdminCustomerDetailPage() {
  const params = useParams<{ id: string }>()
  const customerId = String(params?.id ?? '')

  const [customer, setCustomer] = useState<CustomerDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!customerId) return
    let active = true
    async function load() {
      try {
        const res = await getAdminCustomerDetail(customerId)
        if (active) setCustomer(res.customer)
      } catch (err) {
        if (active) {
          setError(err instanceof ApiClientError ? err.message : 'Unable to load customer.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [customerId])

  if (loading) {
    return (
      <div className="fintech-card p-12 flex items-center justify-center gap-3 text-sm font-medium text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-[#00A878]" />
        Loading customer profile...
      </div>
    )
  }

  if (error || !customer) {
    return (
      <div className="space-y-4">
        <Link href="/admin/customers" className="inline-flex items-center gap-2 text-sm font-semibold text-[#14243A] hover:text-[#00A878]">
          <ArrowLeft size={16} /> Back to Customers
        </Link>
        <div role="alert" className="fintech-card border-red-200 bg-red-50 p-6 text-sm font-medium text-red-800">
          {error || 'Customer not found.'}
        </div>
      </div>
    )
  }

  const apps = customer.customerProfile?.applications ?? []

  return (
    <div className="space-y-6">
      <Link href="/admin/customers" className="inline-flex items-center gap-2 text-sm font-semibold text-[#14243A] hover:text-[#00A878]">
        <ArrowLeft size={16} /> Back to Customers
      </Link>

      <div className="fintech-card p-6 sm:p-7 grid grid-cols-1 md:grid-cols-3 gap-5">
        <div>
          <span className="text-xs font-bold tracking-[0.14em] uppercase text-[#00916E]">CUSTOMER</span>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-[#14243A]">{customer.fullName}</h1>
          <p className="text-sm font-mono text-slate-600 mt-1">{customer.mobile}</p>
        </div>
        <div className="text-sm space-y-2">
          <p>
            <span className="text-slate-600">Email:</span>{' '}
            <strong className="text-[#14243A]">{customer.email || '—'}</strong>
          </p>
          <p>
            <span className="text-slate-600">Location:</span>{' '}
            <strong className="text-[#14243A]">
              {[customer.customerProfile?.city, customer.customerProfile?.state]
                .filter(Boolean)
                .join(', ') || '—'}
            </strong>
          </p>
          <p>
            <span className="text-slate-600">Occupation:</span>{' '}
            <strong className="text-[#14243A]">
              {customer.customerProfile?.occupation || '—'}
            </strong>
          </p>
        </div>
        <div className="text-sm space-y-2">
          <p>
            <span className="text-slate-600">Registered:</span>{' '}
            <strong className="text-[#14243A]">{formatDate(customer.createdAt)}</strong>
          </p>
          <p>
            <span className="text-slate-600">Preferred Time:</span>{' '}
            <strong className="text-[#14243A]">
              {customer.customerProfile?.preferredContactTime || '—'}
            </strong>
          </p>
          <p>
            <span className="text-slate-600">Status:</span>{' '}
            <strong className="text-[#14243A]">
              {customer.isActive ? 'Active' : 'Inactive'}
            </strong>
          </p>
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#14243A]">
          Application History ({apps.length})
        </h2>
        {apps.length === 0 ? (
          <div className="fintech-card p-10 text-center text-sm font-medium text-slate-600">
            This customer has not submitted any enquiries yet.
          </div>
        ) : (
          <div className="fintech-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-bold uppercase tracking-wider text-slate-600">
                    <th className="py-3.5 px-5">Reference ID</th>
                    <th className="py-3.5 px-5">Service</th>
                    <th className="py-3.5 px-5">Advisor</th>
                    <th className="py-3.5 px-5">Submitted</th>
                    <th className="py-3.5 px-5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {apps.map((app) => {
                    const meta = getStatusMeta(app.currentStatus)
                    return (
                      <tr key={app.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-5 font-mono font-bold text-[#00916E]">
                          {app.referenceId}
                        </td>
                        <td className="py-3.5 px-5 font-semibold text-[#14243A]">{app.service.name}</td>
                        <td className="py-3.5 px-5 text-slate-600">
                          {app.assignments[0]?.advisor.fullName || 'Unassigned'}
                        </td>
                        <td className="py-3.5 px-5 text-slate-600">{formatDate(app.createdAt)}</td>
                        <td className="py-3.5 px-5">
                          <span className={`inline-flex items-center px-3 py-1 rounded-full border text-xs font-semibold ${meta.badgeClass}`}>
                            {meta.label}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

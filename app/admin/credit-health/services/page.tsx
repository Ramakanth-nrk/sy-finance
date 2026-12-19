'use client'

import Link from 'next/link'
import { FormEvent, useCallback, useEffect, useState } from 'react'
import { ArrowLeft, CheckCircle2, Edit3, Loader2, Plus, X } from 'lucide-react'
import {
  ApiClientError,
  createAdminCreditHealthService,
  CreditHealthServiceItem,
  getAdminCreditHealthServices,
  updateAdminCreditHealthService,
} from '@/lib/api'
import { formatInr } from '@/components/credit-health/creditHealthUtils'

export default function AdminCreditHealthServicesPage() {
  const [services, setServices] = useState<CreditHealthServiceItem[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('399')
  const [displayOrder, setDisplayOrder] = useState('1')

  const loadServices = useCallback(async () => {
    try {
      const res = await getAdminCreditHealthServices()
      setServices(res.services)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadServices()
  }, [loadServices])

  function openCreate() {
    setEditingId(null)
    setName('')
    setDescription('')
    setPrice('399')
    setDisplayOrder(String(services.length + 1))
    setShowForm(true)
  }

  function openEdit(svc: CreditHealthServiceItem) {
    setEditingId(svc.id)
    setName(svc.name)
    setDescription(svc.description)
    setPrice(String(svc.price))
    setDisplayOrder(String(svc.displayOrder))
    setShowForm(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setFeedback('')
    setSaving(true)
    try {
      if (editingId) {
        await updateAdminCreditHealthService(editingId, {
          name: name.trim(),
          description: description.trim(),
          price: Number(price) || 0,
          displayOrder: Number(displayOrder) || 0,
        })
        setFeedback('Credit Health service updated. Existing requests keep their original fee snapshot.')
      } else {
        await createAdminCreditHealthService({
          name: name.trim(),
          description: description.trim(),
          price: Number(price) || 0,
          displayOrder: Number(displayOrder) || 0,
        })
        setFeedback('Credit Health service created.')
      }
      setShowForm(false)
      await loadServices()
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to save service.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <Link
        href="/admin/credit-health"
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#14243A] hover:text-[#00A878]"
      >
        <ArrowLeft size={16} /> Back to Credit Health Requests
      </Link>

      <div className="fintech-card p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold tracking-[0.14em] uppercase text-[#00916E]">
            CREDIT HEALTH CATALOGUE
          </span>
          <h1 className="mt-1.5 text-2xl sm:text-[32px] font-extrabold tracking-tight text-[#14243A]">
            Credit Health Services &amp; Pricing
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600">
            Configure SY consultation fees, descriptions, display order, and active visibility.
          </p>
        </div>

        <button
          type="button"
          onClick={() => (showForm ? setShowForm(false) : openCreate())}
          className="fintech-btn-primary inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl text-sm self-start sm:self-center cursor-pointer"
        >
          {showForm ? <X size={16} /> : <Plus size={16} />}
          {showForm ? 'Close Form' : 'New Service'}
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-5 py-3.5 text-sm font-medium text-[#14243A]"
        >
          <CheckCircle2 size={18} className="text-[#00A878] shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-5 py-3.5 text-sm text-red-800">
          {error}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="fintech-card p-6 sm:p-7 space-y-4">
          <h2 className="text-lg font-bold text-[#14243A]">
            {editingId ? 'Edit Credit Health Service' : 'Create Credit Health Service'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <label className="block sm:col-span-1">
              <span className="block font-semibold text-[#14243A] mb-1.5">Service Name *</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-[#14243A]"
              />
            </label>
            <label className="block">
              <span className="block font-semibold text-[#14243A] mb-1.5">SY Fee (₹) *</span>
              <input
                type="number"
                required
                min={0}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-[#14243A]"
              />
            </label>
            <label className="block">
              <span className="block font-semibold text-[#14243A] mb-1.5">Display Order</span>
              <input
                type="number"
                min={0}
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-[#14243A]"
              />
            </label>
            <label className="block sm:col-span-3">
              <span className="block font-semibold text-[#14243A] mb-1.5">Description *</span>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#14243A]"
              />
            </label>
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[44px] px-5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#14243A] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="fintech-btn-primary min-h-[44px] px-6 rounded-xl text-sm cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Service'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="fintech-card p-12 flex items-center justify-center gap-3 text-sm text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-[#00A878]" />
          Loading services...
        </div>
      ) : (
        <div className="fintech-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <th className="py-3.5 px-5">Order</th>
                  <th className="py-3.5 px-5">Service</th>
                  <th className="py-3.5 px-5">SY Fee</th>
                  <th className="py-3.5 px-5">Requests</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {services.map((svc) => (
                  <tr key={svc.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-4 px-5 font-mono text-slate-600">#{svc.displayOrder}</td>
                    <td className="py-4 px-5">
                      <p className="font-bold text-[#14243A]">{svc.name}</p>
                      <p className="text-[13px] text-slate-600 mt-0.5">{svc.description}</p>
                    </td>
                    <td className="py-4 px-5 font-extrabold text-[#00916E] whitespace-nowrap">
                      {formatInr(svc.price)}
                    </td>
                    <td className="py-4 px-5 font-semibold text-[#14243A]">
                      {svc._count?.requests ?? 0}
                    </td>
                    <td className="py-4 px-5">
                      <span
                        className={`inline-flex items-center px-3 py-1 rounded-full border text-xs font-semibold ${
                          svc.isActive
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {svc.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-4 px-5 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => openEdit(svc)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-100 text-xs font-semibold text-[#14243A] hover:bg-[#292D91] hover:!text-white cursor-pointer transition-all"
                      >
                        <Edit3 size={14} /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await updateAdminCreditHealthService(svc.id, { isActive: !svc.isActive })
                          await loadServices()
                        }}
                        className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        {svc.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

'use client'

import { useSearchParams } from 'next/navigation'
import { FormEvent, Suspense, useCallback, useEffect, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react'
import {
  AdminChecklistItem,
  AdminServiceOption,
  ApiClientError,
  createAdminChecklistItem,
  deleteAdminChecklistItem,
  getAdminServiceChecklists,
  getAdminServices,
  reorderAdminChecklistItems,
  updateAdminChecklistItem,
} from '@/lib/api'
import CustomSelect from '@/components/ui/CustomSelect'

function ChecklistsManager() {
  const searchParams = useSearchParams()
  const initialServiceId = searchParams.get('serviceId') ?? ''

  const [services, setServices] = useState<AdminServiceOption[]>([])
  const [selectedServiceId, setSelectedServiceId] = useState(initialServiceId)
  const [items, setItems] = useState<AdminChecklistItem[]>([])
  const [loading, setLoading] = useState(true)
  const [itemsLoading, setItemsLoading] = useState(false)

  const [documentName, setDocumentName] = useState('')
  const [description, setDescription] = useState('')
  const [isRequired, setIsRequired] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    void getAdminServices()
      .then((res) => {
        setServices(res.services)
        if (!selectedServiceId && res.services.length > 0) {
          setSelectedServiceId(res.services[0].id)
        }
      })
      .finally(() => setLoading(false))
  }, [selectedServiceId])

  const loadItems = useCallback(async (serviceId: string) => {
    if (!serviceId) return
    setItemsLoading(true)
    try {
      const res = await getAdminServiceChecklists(serviceId)
      setItems(res.items)
    } finally {
      setItemsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (selectedServiceId) {
      void loadItems(selectedServiceId)
    }
  }, [selectedServiceId, loadItems])

  async function handleAddItem(e: FormEvent) {
    e.preventDefault()
    if (!selectedServiceId || !documentName.trim()) return
    setError('')
    setFeedback('')
    try {
      await createAdminChecklistItem(selectedServiceId, {
        documentName: documentName.trim(),
        description: description.trim() || null,
        isRequired,
      })
      setDocumentName('')
      setDescription('')
      setIsRequired(false)
      setFeedback('Indicative checklist item added.')
      await loadItems(selectedServiceId)
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to add checklist item.')
    }
  }

  async function handleMove(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= items.length) return
    const next = [...items]
    const [moved] = next.splice(index, 1)
    next.splice(target, 0, moved)
    setItems(next)
    await reorderAdminChecklistItems(
      selectedServiceId,
      next.map((i) => i.id),
    )
    setFeedback('Checklist order updated.')
  }

  if (loading) {
    return (
      <div className="fintech-card p-12 flex items-center justify-center gap-3 text-sm font-medium text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-[#00A878]" />
        Loading services...
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="fintech-card p-6 sm:p-7">
        <span className="text-xs font-bold tracking-[0.14em] uppercase text-[#00916E]">
          DOCUMENT CHECKLISTS
        </span>
        <h1 className="mt-1.5 text-2xl sm:text-[32px] font-extrabold tracking-tight text-[#14243A]">
          Indicative Document Checklists
        </h1>
        <p className="mt-1.5 text-sm sm:text-base text-slate-600">
          Manage informational checklist items displayed to customers. Previously submitted applications preserve their submission-time snapshot.
        </p>
      </div>

      <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 sm:p-5 text-sm text-slate-600">
        Document requirements are indicative and may vary depending on the financial institution and service. Actual documents are collected manually by the SY team outside the platform.
      </div>

      {feedback && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-5 py-3.5 text-sm font-medium text-[#14243A]"
        >
          <CheckCircle2 size={18} className="text-[#00A878] shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-5 py-3.5 text-sm font-medium text-red-800">
          {error}
        </div>
      )}

      <div className="fintech-card p-6">
        <div className="max-w-md">
          <CustomSelect
            label="Select Service"
            searchable
            searchPlaceholder="Search services..."
            value={selectedServiceId}
            onChange={setSelectedServiceId}
            options={services.map((s) => ({
              value: s.id,
              label: `${s.name} (${s.category.name})`,
              keywords: `${s.name} ${s.category.name}`,
            }))}
          />
        </div>
      </div>

      <form onSubmit={handleAddItem} className="fintech-card p-6 space-y-4">
        <h2 className="text-lg font-bold text-[#14243A]">Add Indicative Checklist Item</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <label className="block">
            <span className="block font-semibold text-[#14243A] mb-1.5">Document Name *</span>
            <input
              type="text"
              required
              maxLength={150}
              value={documentName}
              onChange={(e) => setDocumentName(e.target.value)}
              placeholder="e.g. Salary Slips (last 3 months)"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-[#14243A] focus:border-[#00A878] focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="block font-semibold text-[#14243A] mb-1.5">Description (optional)</span>
            <input
              type="text"
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief guidance for the customer"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-[#14243A] focus:border-[#00A878] focus:outline-none"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2.5 text-sm font-medium text-[#14243A] cursor-pointer">
            <input
              type="checkbox"
              checked={isRequired}
              onChange={(e) => setIsRequired(e.target.checked)}
              className="h-4 w-4 accent-[#00A878] rounded"
            />
            <span>Typically required (indicative indicator)</span>
          </label>

          <button type="submit" className="fintech-btn-primary inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl text-sm cursor-pointer">
            <Plus size={16} /> Add Item
          </button>
        </div>
      </form>

      <div className="fintech-card overflow-hidden">
        {itemsLoading ? (
          <div className="p-10 flex items-center justify-center gap-3 text-sm font-medium text-slate-600">
            <Loader2 className="h-5 w-5 animate-spin text-[#00A878]" />
            Loading checklist items...
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm font-medium text-slate-600">
            No checklist items configured for this service yet.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((item, idx) => (
              <li
                key={item.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm hover:bg-slate-50/70 transition-colors"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono font-semibold text-slate-500">#{idx + 1}</span>
                    <span className="font-bold text-[#14243A]">{item.documentName}</span>
                    <span className="px-2.5 py-0.5 rounded-full border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      {item.isRequired ? 'Indicative Core' : 'If Applicable'}
                    </span>
                    {!item.isActive && (
                      <span className="px-2.5 py-0.5 rounded-full border border-slate-200 bg-slate-100 text-xs font-semibold text-slate-600">
                        Inactive
                      </span>
                    )}
                  </div>
                  {item.description && <p className="text-slate-600 mt-1">{item.description}</p>}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => void handleMove(idx, -1)}
                    aria-label="Move up"
                    className="p-2 rounded-xl border border-slate-200 text-[#14243A] hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowUp size={15} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === items.length - 1}
                    onClick={() => void handleMove(idx, 1)}
                    aria-label="Move down"
                    className="p-2 rounded-xl border border-slate-200 text-[#14243A] hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowDown size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await updateAdminChecklistItem(item.id, { isActive: !item.isActive })
                      await loadItems(selectedServiceId)
                    }}
                    className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-[#14243A] hover:bg-slate-100 cursor-pointer"
                  >
                    {item.isActive ? 'Disable' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteAdminChecklistItem(item.id)
                      setFeedback('Checklist item removed.')
                      await loadItems(selectedServiceId)
                    }}
                    aria-label="Delete item"
                    className="p-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

export default function AdminChecklistsPage() {
  return (
    <Suspense fallback={<div className="fintech-card p-10 text-sm font-medium text-slate-600">Loading...</div>}>
      <ChecklistsManager />
    </Suspense>
  )
}

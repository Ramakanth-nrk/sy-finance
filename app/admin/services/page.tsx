'use client'

import Link from 'next/link'
import { FormEvent, useCallback, useEffect, useState } from 'react'
import { CheckCircle2, Edit3, Loader2, Plus, X } from 'lucide-react'
import {
  AdminCategoryRow,
  AdminServiceOption,
  ApiClientError,
  createAdminCategory,
  createAdminService,
  getAdminCategories,
  getAdminServices,
  updateAdminCategory,
  updateAdminService,
  updateAdminServiceStatus,
} from '@/lib/api'
import CustomSelect from '@/components/ui/CustomSelect'

export default function AdminServicesPage() {
  const [categories, setCategories] = useState<AdminCategoryRow[]>([])
  const [services, setServices] = useState<AdminServiceOption[]>([])
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  // Category form state
  const [showCatForm, setShowCatForm] = useState(false)
  const [catName, setCatName] = useState('')
  const [catDesc, setCatDesc] = useState('')

  // Service form state (create or edit)
  const [showSvcForm, setShowSvcForm] = useState(false)
  const [editingSvcId, setEditingSvcId] = useState<string | null>(null)
  const [svcCategoryId, setSvcCategoryId] = useState('')
  const [svcName, setSvcName] = useState('')
  const [svcSlug, setSvcSlug] = useState('')
  const [svcShortDesc, setSvcShortDesc] = useState('')
  const [svcDetailedDesc, setSvcDetailedDesc] = useState('')
  const [svcIcon, setSvcIcon] = useState('wallet')
  const [svcOrder, setSvcOrder] = useState('1')
  const [saving, setSaving] = useState(false)

  const loadAll = useCallback(async () => {
    try {
      const [catRes, svcRes] = await Promise.all([getAdminCategories(), getAdminServices()])
      setCategories(catRes.categories)
      setServices(svcRes.services)
      if (!svcCategoryId && catRes.categories.length > 0) {
        setSvcCategoryId(catRes.categories[0].id)
      }
    } finally {
      setLoading(false)
    }
  }, [svcCategoryId])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  function openCreateService() {
    setEditingSvcId(null)
    setSvcCategoryId(categories[0]?.id ?? '')
    setSvcName('')
    setSvcSlug('')
    setSvcShortDesc('')
    setSvcDetailedDesc('')
    setSvcIcon('wallet')
    setSvcOrder(String(services.length + 1))
    setShowSvcForm(true)
  }

  function openEditService(svc: AdminServiceOption) {
    setEditingSvcId(svc.id)
    setSvcCategoryId(svc.categoryId ?? svc.category.id)
    setSvcName(svc.name)
    setSvcSlug(svc.slug)
    setSvcShortDesc(svc.shortDescription ?? '')
    setSvcDetailedDesc(svc.detailedDescription ?? '')
    setSvcIcon(svc.icon ?? 'wallet')
    setSvcOrder(String(svc.displayOrder ?? 1))
    setShowSvcForm(true)
  }

  async function handleCreateCategory(e: FormEvent) {
    e.preventDefault()
    setError('')
    setFeedback('')
    setSaving(true)
    try {
      await createAdminCategory({
        name: catName.trim(),
        description: catDesc.trim() || null,
      })
      setCatName('')
      setCatDesc('')
      setShowCatForm(false)
      setFeedback('Category created successfully.')
      await loadAll()
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to create category.')
    } finally {
      setSaving(false)
    }
  }

  async function handleSaveService(e: FormEvent) {
    e.preventDefault()
    setError('')
    setFeedback('')
    setSaving(true)
    try {
      if (editingSvcId) {
        await updateAdminService(editingSvcId, {
          categoryId: svcCategoryId,
          name: svcName.trim(),
          slug: svcSlug.trim() || undefined,
          shortDescription: svcShortDesc.trim(),
          detailedDescription: svcDetailedDesc.trim() || null,
          icon: svcIcon.trim() || 'wallet',
          displayOrder: Number(svcOrder) || 1,
        })
        setFeedback('Service updated successfully.')
      } else {
        await createAdminService({
          categoryId: svcCategoryId,
          name: svcName.trim(),
          slug: svcSlug.trim() || undefined,
          shortDescription: svcShortDesc.trim(),
          detailedDescription: svcDetailedDesc.trim() || null,
          icon: svcIcon.trim() || 'wallet',
          displayOrder: Number(svcOrder) || 1,
        })
        setFeedback('Service created successfully.')
      }
      setShowSvcForm(false)
      await loadAll()
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to save service.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="fintech-card p-12 flex items-center justify-center gap-3 text-sm font-medium text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-[#00A878]" />
        Loading services &amp; categories...
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="fintech-card p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold tracking-[0.14em] uppercase text-[#00916E]">
            SERVICE CATALOGUE
          </span>
          <h1 className="mt-1.5 text-2xl sm:text-[32px] font-extrabold tracking-tight text-[#14243A]">
            Services &amp; Categories
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600">
            Configure financial service categories, descriptions, and public visibility.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setShowCatForm((p) => !p)}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#14243A] hover:border-[#292A87] hover:bg-slate-50 cursor-pointer transition-all"
          >
            {showCatForm ? <X size={16} /> : <Plus size={16} />}
            {showCatForm ? 'Close Category' : 'Add Category'}
          </button>
          <button
            type="button"
            onClick={openCreateService}
            className="fintech-btn-primary inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl text-sm cursor-pointer"
          >
            <Plus size={16} /> Add Service
          </button>
        </div>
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

      {showCatForm && (
        <form onSubmit={handleCreateCategory} className="fintech-card p-6 sm:p-7 space-y-4">
          <h2 className="text-lg font-bold text-[#14243A]">New Service Category</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <label className="block">
              <span className="block font-semibold text-[#14243A] mb-1.5">Category Name *</span>
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g. Wealth Guidance"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-[#14243A] focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="block font-semibold text-[#14243A] mb-1.5">Description</span>
              <input
                type="text"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Short category summary"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-[#14243A] focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none"
              />
            </label>
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="fintech-btn-primary min-h-[44px] px-6 rounded-xl text-sm cursor-pointer">
              Save Category
            </button>
          </div>
        </form>
      )}

      {showSvcForm && (
        <form onSubmit={handleSaveService} className="fintech-card p-6 sm:p-7 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#14243A]">
              {editingSvcId ? 'Edit Service' : 'Create New Service'}
            </h2>
            <button
              type="button"
              onClick={() => setShowSvcForm(false)}
              className="text-sm font-semibold text-slate-600 hover:text-[#14243A] cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="block">
              <CustomSelect
                label="Category"
                required
                searchable={categories.length > 6}
                value={svcCategoryId}
                onChange={setSvcCategoryId}
                options={categories.map((c) => ({
                  value: c.id,
                  label: c.name,
                }))}
              />
            </div>

            <label className="block">
              <span className="block font-semibold text-[#14243A] mb-1.5">Service Name *</span>
              <input
                type="text"
                required
                value={svcName}
                onChange={(e) => setSvcName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-[#14243A] focus:border-[#00A878] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="block font-semibold text-[#14243A] mb-1.5">Slug (optional)</span>
              <input
                type="text"
                value={svcSlug}
                onChange={(e) => setSvcSlug(e.target.value)}
                placeholder="auto-generated if blank"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 font-mono text-sm text-[#14243A] focus:border-[#00A878] focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <div className="block">
                <CustomSelect
                  label="Icon Key"
                  searchable
                  searchPlaceholder="Search icons..."
                  value={svcIcon}
                  onChange={setSvcIcon}
                  options={[
                    { value: 'wallet', label: 'wallet' },
                    { value: 'briefcase', label: 'briefcase' },
                    { value: 'house', label: 'house' },
                    { value: 'car', label: 'car' },
                    { value: 'graduation-cap', label: 'graduation-cap' },
                    { value: 'chart', label: 'chart' },
                    { value: 'file', label: 'file' },
                    { value: 'shield', label: 'shield' },
                    { value: 'heart', label: 'heart' },
                    { value: 'life', label: 'life' },
                    { value: 'users', label: 'users' },
                    { value: 'help', label: 'help' },
                  ]}
                />
              </div>

              <label className="block">
                <span className="block font-semibold text-[#14243A] mb-1.5">Display Order</span>
                <input
                  type="number"
                  min={0}
                  value={svcOrder}
                  onChange={(e) => setSvcOrder(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-[#14243A] focus:border-[#00A878] focus:outline-none"
                />
              </label>
            </div>

            <label className="block sm:col-span-2">
              <span className="block font-semibold text-[#14243A] mb-1.5">Short Description *</span>
              <input
                type="text"
                required
                maxLength={300}
                value={svcShortDesc}
                onChange={(e) => setSvcShortDesc(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-[#14243A] focus:border-[#00A878] focus:outline-none"
              />
            </label>

            <label className="block sm:col-span-2">
              <span className="block font-semibold text-[#14243A] mb-1.5">Detailed Description</span>
              <textarea
                rows={3}
                maxLength={2000}
                value={svcDetailedDesc}
                onChange={(e) => setSvcDetailedDesc(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#14243A] focus:border-[#00A878] focus:outline-none"
              />
            </label>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowSvcForm(false)}
              className="min-h-[44px] px-5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#14243A] hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className="fintech-btn-primary min-h-[44px] px-6 rounded-xl text-sm cursor-pointer">
              {editingSvcId ? 'Save Changes' : 'Create Service'}
            </button>
          </div>
        </form>
      )}

      {/* Categories Table */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#14243A]">Service Categories</h2>
        <div className="fintech-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <th className="py-3.5 px-5">Category</th>
                  <th className="py-3.5 px-5">Slug</th>
                  <th className="py-3.5 px-5">Services</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-5 font-semibold text-[#14243A]">{cat.name}</td>
                    <td className="py-3.5 px-5 font-mono text-slate-600">{cat.slug}</td>
                    <td className="py-3.5 px-5 font-semibold text-[#14243A]">{cat._count.services}</td>
                    <td className="py-3.5 px-5">
                      <span
                        className={`inline-flex items-center px-3 py-1 rounded-full border text-xs font-semibold ${
                          cat.isActive
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {cat.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          await updateAdminCategory(cat.id, { isActive: !cat.isActive })
                          await loadAll()
                        }}
                        className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-[#14243A] hover:bg-slate-100 cursor-pointer transition-colors"
                      >
                        {cat.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Services Table */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#14243A]">Services ({services.length})</h2>
        <div className="fintech-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <th className="py-3.5 px-5">Service Name</th>
                  <th className="py-3.5 px-5">Category</th>
                  <th className="py-3.5 px-5">Checklist Items</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {services.map((svc) => (
                  <tr key={svc.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-4 px-5">
                      <p className="font-semibold text-[#14243A]">{svc.name}</p>
                      <p className="text-[13px] text-slate-600 mt-0.5">{svc.shortDescription}</p>
                    </td>
                    <td className="py-4 px-5 text-slate-600 font-medium">{svc.category.name}</td>
                    <td className="py-4 px-5">
                      <Link
                        href={`/admin/checklists?serviceId=${svc.id}`}
                        className="font-semibold text-[#00916E] hover:underline"
                      >
                        {svc._count?.checklists ?? 0} items →
                      </Link>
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
                        onClick={() => openEditService(svc)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-100 text-xs font-semibold text-[#14243A] hover:bg-[#292A87] hover:text-white cursor-pointer transition-all"
                      >
                        <Edit3 size={14} /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await updateAdminServiceStatus(svc.id, !svc.isActive)
                          await loadAll()
                        }}
                        className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-[#14243A] cursor-pointer transition-colors"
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
      </section>
    </div>
  )
}

'use client'

import { FormEvent, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { AdminServiceOption, ApiClientError } from '@/lib/api'

interface AdvisorFormValues {
  fullName: string
  email: string
  mobile: string
  password: string
  employeeCode: string
  designation: string
  department: string
  isActive: boolean
  serviceIds: string[]
}

interface AdvisorFormProps {
  mode: 'create' | 'edit'
  services: AdminServiceOption[]
  initialValues?: Partial<AdvisorFormValues>
  onSubmit: (values: AdvisorFormValues) => Promise<void>
  onCancel?: () => void
}

export default function AdvisorForm({
  mode,
  services,
  initialValues,
  onSubmit,
  onCancel,
}: AdvisorFormProps) {
  const [fullName, setFullName] = useState(initialValues?.fullName ?? '')
  const [email, setEmail] = useState(initialValues?.email ?? '')
  const [mobile, setMobile] = useState(initialValues?.mobile ?? '')
  const [password, setPassword] = useState('')
  const [employeeCode, setEmployeeCode] = useState(initialValues?.employeeCode ?? '')
  const [designation, setDesignation] = useState(initialValues?.designation ?? '')
  const [department, setDepartment] = useState(initialValues?.department ?? '')
  const [isActive, setIsActive] = useState(initialValues?.isActive ?? true)
  const [serviceIds, setServiceIds] = useState<string[]>(initialValues?.serviceIds ?? [])

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  function toggleService(id: string) {
    setServiceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')

    if (mode === 'create' && password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    setSubmitting(true)
    try {
      await onSubmit({
        fullName: fullName.trim(),
        email: email.trim(),
        mobile: mobile.trim(),
        password,
        employeeCode: employeeCode.trim(),
        designation: designation.trim(),
        department: department.trim(),
        isActive,
        serviceIds,
      })
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to save advisor.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block">
          <span className="block text-sm font-semibold text-[#14243A] mb-1.5">Full Name *</span>
          <input
            type="text"
            required
            maxLength={100}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-[#14243A] focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none transition-all"
          />
        </label>

        <label className="block">
          <span className="block text-sm font-semibold text-[#14243A] mb-1.5">Email Address *</span>
          <input
            type="email"
            required
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-[#14243A] focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none transition-all"
          />
        </label>

        <label className="block">
          <span className="block text-sm font-semibold text-[#14243A] mb-1.5">Mobile Number *</span>
          <input
            type="tel"
            required
            maxLength={20}
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-[#14243A] focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none transition-all"
          />
        </label>

        <label className="block">
          <span className="block text-sm font-semibold text-[#14243A] mb-1.5">
            {mode === 'create' ? 'Initial Password *' : 'New Password (leave blank to keep)'}
          </span>
          <input
            type="password"
            required={mode === 'create'}
            minLength={mode === 'create' ? 8 : undefined}
            maxLength={100}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 8 characters"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-[#14243A] focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none transition-all"
          />
        </label>

        <label className="block">
          <span className="block text-sm font-semibold text-[#14243A] mb-1.5">Employee Code</span>
          <input
            type="text"
            maxLength={50}
            value={employeeCode}
            onChange={(e) => setEmployeeCode(e.target.value)}
            placeholder="e.g. SY-ADV-01"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-[#14243A] focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none transition-all"
          />
        </label>

        <label className="block">
          <span className="block text-sm font-semibold text-[#14243A] mb-1.5">Designation</span>
          <input
            type="text"
            maxLength={100}
            value={designation}
            onChange={(e) => setDesignation(e.target.value)}
            placeholder="e.g. Senior Loan Advisor"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-[#14243A] focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none transition-all"
          />
        </label>

        <label className="block">
          <span className="block text-sm font-semibold text-[#14243A] mb-1.5">Department</span>
          <input
            type="text"
            maxLength={100}
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="e.g. Retail Loans"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-[#14243A] focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none transition-all"
          />
        </label>

        {mode === 'create' && (
          <label className="flex items-center gap-2.5 pt-6 text-sm font-semibold text-[#14243A] cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[#00A878] rounded"
            />
            <span>Account Active</span>
          </label>
        )}
      </div>

      <div className="border-t border-slate-200 pt-5">
        <p className="text-sm font-semibold text-[#14243A] mb-3">
          Permitted Services ({serviceIds.length} selected)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto rounded-2xl border border-slate-200 p-4 bg-slate-50/70">
          {services.map((svc) => (
            <label
              key={svc.id}
              className="flex items-center gap-2.5 text-sm text-[#14243A] cursor-pointer py-1"
            >
              <input
                type="checkbox"
                checked={serviceIds.includes(svc.id)}
                onChange={() => toggleService(svc.id)}
                className="h-4 w-4 accent-[#00A878] rounded"
              />
              <span>{svc.name}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#14243A] hover:bg-slate-50 cursor-pointer transition-colors"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="fintech-btn-primary inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-xl text-sm disabled:opacity-60 cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              Saving...
            </>
          ) : mode === 'create' ? (
            'Create Advisor'
          ) : (
            'Save Changes'
          )}
        </button>
      </div>
    </form>
  )
}

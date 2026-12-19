'use client'

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { getAdvisorProfile } from '@/lib/api'
import { formatDate } from '@/components/customer/statusUtils'

type AdvisorProfileData = Awaited<ReturnType<typeof getAdvisorProfile>>['profile']

export default function AdvisorProfilePage() {
  const [profile, setProfile] = useState<AdvisorProfileData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    void getAdvisorProfile()
      .then((res) => setProfile(res.profile))
      .finally(() => setLoading(false))
  }, [])

  if (loading || !profile) {
    return (
      <div className="fintech-card p-12 flex items-center justify-center gap-3 text-sm font-medium text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-[#00A878]" />
        Loading profile...
      </div>
    )
  }

  const perms = profile.advisorProfile?.servicePermissions ?? []

  return (
    <div className="space-y-6">
      <div className="fintech-card p-6 sm:p-7">
        <span className="text-xs font-bold tracking-[0.14em] uppercase text-[#00916E]">
          MY PROFILE
        </span>
        <h1 className="mt-1.5 text-2xl sm:text-[32px] font-extrabold tracking-tight text-[#14243A]">
          Advisor Details
        </h1>
      </div>

      <div className="fintech-card p-6 sm:p-7 grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
        <div>
          <p className="text-slate-600 font-medium">Full Name</p>
          <p className="font-bold text-[#14243A] mt-1">{profile.fullName}</p>
        </div>
        <div>
          <p className="text-slate-600 font-medium">Email</p>
          <p className="font-bold text-[#14243A] mt-1">{profile.email}</p>
        </div>
        <div>
          <p className="text-slate-600 font-medium">Mobile</p>
          <p className="font-mono font-bold text-[#14243A] mt-1">{profile.mobile}</p>
        </div>
        <div>
          <p className="text-slate-600 font-medium">Employee Code</p>
          <p className="font-semibold text-[#14243A] mt-1">{profile.advisorProfile?.employeeCode || '—'}</p>
        </div>
        <div>
          <p className="text-slate-600 font-medium">Designation / Department</p>
          <p className="font-semibold text-[#14243A] mt-1">
            {[profile.advisorProfile?.designation, profile.advisorProfile?.department]
              .filter(Boolean)
              .join(' · ') || '—'}
          </p>
        </div>
        <div>
          <p className="text-slate-600 font-medium">Joined</p>
          <p className="font-semibold text-[#14243A] mt-1">{formatDate(profile.createdAt)}</p>
        </div>
      </div>

      <div className="fintech-card p-6 sm:p-7 space-y-4">
        <h2 className="text-lg font-bold text-[#14243A]">Permitted Services</h2>
        {perms.length === 0 ? (
          <p className="text-sm text-slate-600">No service permissions assigned yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2.5">
            {perms.map((p) => (
              <span
                key={p.service.id}
                className="px-3.5 py-1.5 rounded-full bg-slate-50 border border-slate-200 text-sm font-semibold text-[#14243A]"
              >
                {p.service.name} ({p.service.category.name})
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

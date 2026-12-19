'use client'

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { AuthUser, getCustomerProfile } from '@/lib/api'
import { useCustomerPortal } from '@/components/customer/CustomerPortalContext'
import CustomerProfileForm from '@/components/customer/CustomerProfileForm'

export default function CustomerProfilePage() {
  const { setUser } = useCustomerPortal()
  const [profile, setProfile] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const res = await getCustomerProfile()
        if (active) setProfile(res.profile)
      } catch {
        if (active) setError('Unable to load your profile right now.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [])

  function handleUpdated(updated: AuthUser) {
    setProfile(updated)
    setUser(updated)
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="fintech-card p-6">
        <span className="inline-block text-[11px] font-bold uppercase tracking-[0.1em] text-[#00A878]">
          MY PROFILE
        </span>
        <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#172F55] m-0">
          Account &amp; Contact Information
        </h1>
        <p className="mt-1.5 text-xs sm:text-sm text-[#64748B] m-0">
          Manage your name, optional email, contact preferences, and profile photo.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-800"
        >
          {error}
        </div>
      )}

      {loading || !profile ? (
        <div className="fintech-card p-10 flex items-center justify-center gap-2 text-xs text-[#64748B]">
          <Loader2 className="h-4 w-4 animate-spin text-[#00A878]" />
          Loading profile...
        </div>
      ) : (
        <CustomerProfileForm profile={profile} onProfileUpdated={handleUpdated} />
      )}
    </div>
  )
}

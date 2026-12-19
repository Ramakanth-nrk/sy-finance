'use client'

import { ChangeEvent, FormEvent, useRef, useState } from 'react'
import { Camera, CheckCircle2, Loader2, Trash2, UserRound } from 'lucide-react'
import {
  ApiClientError,
  AuthUser,
  removeCustomerProfilePhoto,
  resolveBackendAssetUrl,
  updateCustomerProfile,
  uploadCustomerProfilePhoto,
} from '@/lib/api'
import { formatDate } from './statusUtils'
import CustomSelect from '@/components/ui/CustomSelect'

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp'])
const MAX_SIZE_BYTES = 2 * 1024 * 1024

interface CustomerProfileFormProps {
  profile: AuthUser
  onProfileUpdated: (updated: AuthUser) => void
}

export default function CustomerProfileForm({
  profile,
  onProfileUpdated,
}: CustomerProfileFormProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [fullName, setFullName] = useState(profile.fullName)
  const [email, setEmail] = useState(profile.email ?? '')
  const [city, setCity] = useState(profile.customerProfile?.city ?? '')
  const [state, setState] = useState(profile.customerProfile?.state ?? '')
  const [occupation, setOccupation] = useState(profile.customerProfile?.occupation ?? '')
  const [preferredContactTime, setPreferredContactTime] = useState(
    profile.customerProfile?.preferredContactTime ?? '',
  )
  const [photoUrl, setPhotoUrl] = useState(profile.customerProfile?.profilePhotoUrl ?? null)

  const [saving, setSaving] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const resolvedPhotoUrl = resolveBackendAssetUrl(photoUrl)

  async function handleSave(event: FormEvent) {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.')
      return
    }

    setSaving(true)
    try {
      const res = await updateCustomerProfile({
        fullName: fullName.trim(),
        email: email.trim() || null,
        city: city.trim() || null,
        state: state.trim() || null,
        occupation: occupation.trim() || null,
        preferredContactTime: preferredContactTime.trim() || null,
      })
      onProfileUpdated(res.profile)
      setSuccess(res.message)
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to update profile.')
    } finally {
      setSaving(false)
    }
  }

  async function handlePhotoSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setError('')
    setSuccess('')

    if (!ALLOWED_TYPES.has(file.type.toLowerCase())) {
      setError('Please select a JPG, JPEG, PNG, or WebP image.')
      return
    }

    if (file.size > MAX_SIZE_BYTES) {
      setError('Profile photo must be 2 MB or smaller.')
      return
    }

    setPhotoBusy(true)
    try {
      const dataBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result ?? ''))
        reader.onerror = () => reject(new Error('Failed to read image file'))
        reader.readAsDataURL(file)
      })

      const res = await uploadCustomerProfilePhoto({
        mimeType: file.type,
        dataBase64,
      })

      setPhotoUrl(res.profilePhotoUrl)
      onProfileUpdated({
        ...profile,
        customerProfile: profile.customerProfile
          ? { ...profile.customerProfile, profilePhotoUrl: res.profilePhotoUrl }
          : null,
      })
      setSuccess('Profile photo updated successfully.')
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to upload profile photo.')
    } finally {
      setPhotoBusy(false)
    }
  }

  async function handleRemovePhoto() {
    setError('')
    setSuccess('')
    setPhotoBusy(true)
    try {
      await removeCustomerProfilePhoto()
      setPhotoUrl(null)
      onProfileUpdated({
        ...profile,
        customerProfile: profile.customerProfile
          ? { ...profile.customerProfile, profilePhotoUrl: null }
          : null,
      })
      setSuccess('Profile photo removed.')
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to remove profile photo.')
    } finally {
      setPhotoBusy(false)
    }
  }

  const inputClass =
    'w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white focus:border-[#292D91] focus:ring-3 focus:ring-[#292D91]/10 focus:outline-none text-sm text-[#172F55] transition-all'
  const labelClass = 'block text-xs font-semibold text-[#172F55] mb-1.5'

  return (
    <div className="space-y-6">
      {success && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border border-[#00A878]/30 bg-[#00A878]/8 px-4 py-3 text-xs font-medium text-[#172F55]"
        >
          <CheckCircle2 className="h-4 w-4 text-[#00A878] shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
        >
          {error}
        </div>
      )}

      {/* Profile Photo Card */}
      <div className="fintech-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          {resolvedPhotoUrl ? (
            <img
              src={resolvedPhotoUrl}
              alt={fullName}
              className="h-16 w-16 rounded-full object-cover border-2 border-[#00A878]/30 shadow-xs"
            />
          ) : (
            <span className="grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-[#292D91]/12 to-[#00A878]/12 border border-[#E2E8F0] text-[#172F55]">
              <UserRound size={26} />
            </span>
          )}
          <div>
            <h2 className="text-sm font-extrabold text-[#172F55] m-0">Profile Photo</h2>
            <p className="mt-1 text-xs text-[#64748B] m-0">
              Optional. JPG, JPEG, PNG, or WebP up to 2 MB.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handlePhotoSelected}
            className="hidden"
          />
          <button
            type="button"
            disabled={photoBusy}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] text-xs font-semibold text-[#172F55] hover:border-[#00A878] hover:text-[#00A878] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {photoBusy ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
            {photoUrl ? 'Change Photo' : 'Upload Photo'}
          </button>

          {photoUrl && (
            <button
              type="button"
              disabled={photoBusy}
              onClick={() => void handleRemovePhoto()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Trash2 size={14} />
              Remove
            </button>
          )}
        </div>
      </div>

      {/* Profile Details Form */}
      <form onSubmit={handleSave} className="fintech-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E2E8F0]">
          <div>
            <h2 className="text-base font-extrabold text-[#172F55] m-0">Personal Details</h2>
            <p className="text-xs text-[#64748B] mt-1 m-0">
              Keep your contact information up to date so our team can reach you.
            </p>
          </div>
          {profile.createdAt && (
            <span className="text-xs font-medium text-[#64748B] bg-[#F4F7FC] px-3 py-1 rounded-full">
              Member since {formatDate(profile.createdAt)}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className={labelClass}>Full Name *</span>
            <input
              type="text"
              required
              maxLength={100}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className={labelClass}>
              Mobile Number <span className="font-normal text-[#64748B]">(Verified)</span>
            </span>
            <input
              type="text"
              disabled
              value={profile.mobile}
              className="w-full h-11 px-3.5 rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] font-mono text-sm text-[#64748B]"
            />
          </label>

          <label className="block">
            <span className={labelClass}>
              Email Address <span className="font-normal text-[#64748B]">(Optional)</span>
            </span>
            <input
              type="email"
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={inputClass}
            />
          </label>

          <div className="block">
            <span className={labelClass}>Preferred Contact Time</span>
            <CustomSelect
              value={preferredContactTime}
              onChange={setPreferredContactTime}
              clearable
              placeholder="Select preferred time"
              ariaLabel="Preferred Contact Time"
              options={[
                { value: 'Morning (9 am – 12 pm)', label: 'Morning (9 am – 12 pm)' },
                { value: 'Afternoon (12 pm – 4 pm)', label: 'Afternoon (12 pm – 4 pm)' },
                { value: 'Evening (4 pm – 7 pm)', label: 'Evening (4 pm – 7 pm)' },
              ]}
            />
          </div>

          <label className="block">
            <span className={labelClass}>City</span>
            <input
              type="text"
              maxLength={100}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Your city"
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className={labelClass}>State</span>
            <input
              type="text"
              maxLength={100}
              value={state}
              onChange={(e) => setState(e.target.value)}
              placeholder="Your state"
              className={inputClass}
            />
          </label>

          <label className="block sm:col-span-2">
            <span className={labelClass}>
              Occupation <span className="font-normal text-[#64748B]">(Optional)</span>
            </span>
            <input
              type="text"
              maxLength={100}
              value={occupation}
              onChange={(e) => setOccupation(e.target.value)}
              placeholder="Salaried, Business Owner, Student, etc."
              className={inputClass}
            />
          </label>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="fintech-btn-primary inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm disabled:opacity-60 cursor-pointer w-full sm:w-auto"
          >
            {saving ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                Saving...
              </>
            ) : (
              'Save Changes'
            )}
          </button>
        </div>
      </form>
    </div>
  )
}

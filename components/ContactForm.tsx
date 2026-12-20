'use client'

import Link from 'next/link'
import { FormEvent, useEffect, useState } from 'react'
import { ArrowRight, ArrowUpRight, CheckCircle2 } from 'lucide-react'
import BrandLoader from '@/components/ui/BrandLoader'
import { ApiClientError, getPublicServices, submitPublicApplication } from '@/lib/api'
import { services as staticServices } from '@/lib/services'
import CustomSelect from '@/components/ui/CustomSelect'

export default function ContactForm({ initialService = '' }: { initialService?: string }) {
  const [referenceId, setReferenceId] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [serviceOptions, setServiceOptions] = useState<Array<{ slug: string; title: string }>>(
    staticServices.map((s) => ({ slug: s.slug, title: s.title })),
  )

  useEffect(() => {
    let active = true
    void getPublicServices()
      .then((res) => {
        if (active && res.services.length > 0) {
          setServiceOptions(res.services.map((s) => ({ slug: s.slug, title: s.name })))
        }
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    if (!form.reportValidity()) return

    const data = new FormData(form)
    const phone = String(data.get('mobile') ?? '').replace(/[\s()+-]/g, '')
    if (!/^\d{10,15}$/.test(phone)) {
      setError('Enter a valid mobile number, including country code if needed.')
      return
    }

    setError('')
    setSubmitting(true)
    try {
      const res = await submitPublicApplication({
        fullName: String(data.get('name') ?? '').trim(),
        mobile: phone,
        email: String(data.get('email') ?? '').trim() || undefined,
        service: String(data.get('service') ?? '').trim(),
        city: String(data.get('city') ?? '').trim(),
        preferredContactTime: String(data.get('time') ?? '').trim() || undefined,
        message: String(data.get('message') ?? '').trim() || undefined,
        consent: Boolean(data.get('consent')),
      })
      setReferenceId(res.referenceId)
      form.reset()
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to submit your enquiry right now. Please try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  if (referenceId) {
    return (
      <div
        className="bg-[#F5F8FC] border border-[#E2E8F0] rounded-2xl p-6 space-y-4"
        role="status"
      >
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-full bg-[#08A85A] text-white grid place-items-center shrink-0">
            <CheckCircle2 size={22} />
          </span>
          <div>
            <h3 className="text-lg font-extrabold text-[#14243A] m-0">
              Thank you for reaching out.
            </h3>
            <p className="text-xs sm:text-[13px] text-[#64748B] m-0 mt-0.5">
              Our team will contact you shortly to discuss the next steps.
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl px-4 py-3 flex items-center justify-between gap-2 text-xs">
          <span className="text-[#64748B] font-medium">Reference ID</span>
          <span className="font-mono font-bold text-[#292A87] text-sm">{referenceId}</span>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <Link
            href="/login"
            className="btn-brand-gradient inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm"
          >
            Track in Customer Portal <ArrowRight size={15} />
          </Link>
          <button
            type="button"
            className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-sm font-semibold text-[#14243A] bg-white border border-[#E2E8F0] hover:border-[#292A87]/40 transition-colors cursor-pointer"
            onClick={() => setReferenceId('')}
          >
            Send another enquiry
          </button>
        </div>
      </div>
    )
  }

  const inputClass =
    'w-full h-11 px-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:border-[#292A87] focus:outline-none text-sm text-[#14243A] transition-colors'
  const labelClass = 'block text-xs font-semibold text-[#14243A] mb-1.5'

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block">
          <span className={labelClass}>Full name *</span>
          <input
            name="name"
            autoComplete="name"
            required
            maxLength={100}
            placeholder="Your full name"
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className={labelClass}>Mobile number *</span>
          <input
            name="mobile"
            autoComplete="tel"
            inputMode="tel"
            required
            maxLength={20}
            placeholder="10-digit mobile number"
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className={labelClass}>
            Email address <span className="font-normal text-[#64748B]">(Optional)</span>
          </span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            placeholder="you@example.com"
            className={inputClass}
          />
        </label>
        <div className="block">
          <span className={labelClass}>Service you&apos;re interested in *</span>
          <CustomSelect
            name="service"
            defaultValue={initialService}
            required
            searchable
            searchPlaceholder="Search services..."
            placeholder="Select a service"
            ariaLabel="Service you're interested in"
            options={serviceOptions.map((service) => ({
              value: service.title,
              label: service.title,
            }))}
          />
        </div>
        <label className="block">
          <span className={labelClass}>City *</span>
          <input
            name="city"
            autoComplete="address-level2"
            required
            maxLength={100}
            placeholder="Your city"
            className={inputClass}
          />
        </label>
        <div className="block">
          <span className={labelClass}>Preferred contact time</span>
          <CustomSelect
            name="time"
            defaultValue=""
            clearable
            placeholder="Select a time"
            ariaLabel="Preferred contact time"
            options={[
              { value: 'Morning (9 am – 12 pm)', label: 'Morning (9 am – 12 pm)' },
              { value: 'Afternoon (12 pm – 4 pm)', label: 'Afternoon (12 pm – 4 pm)' },
              { value: 'Evening (4 pm – 7 pm)', label: 'Evening (4 pm – 7 pm)' },
            ]}
          />
        </div>
        <label className="block sm:col-span-2">
          <span className={labelClass}>
            How can we help? <span className="font-normal text-[#64748B]">(Optional)</span>
          </span>
          <textarea
            name="message"
            rows={3}
            maxLength={1000}
            placeholder="Share a little about what you’re looking for"
            className="w-full p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:border-[#292A87] focus:outline-none text-sm text-[#14243A] transition-colors resize-y"
          />
        </label>
      </div>

      <label className="flex items-start gap-2.5 text-xs text-[#334155] leading-relaxed cursor-pointer">
        <input
          name="consent"
          type="checkbox"
          required
          className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#292A87] shrink-0"
        />
        <span>
          I agree that SY Financial Services may contact me about this enquiry. I have read the{' '}
          <Link href="/privacy" className="font-semibold text-[#292A87] hover:underline">
            Privacy Policy
          </Link>
          .
        </span>
      </label>

      {error && (
        <p
          className="border border-red-200 bg-red-50 rounded-xl px-3.5 py-2.5 text-xs text-red-800 m-0"
          role="alert"
        >
          {error}
        </p>
      )}

      <button
        className="btn-brand-gradient w-full h-11 rounded-xl text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
        type="submit"
        disabled={submitting}
      >
        {submitting ? (
          <BrandLoader variant="inline" inverted message="Submitting enquiry..." />
        ) : (
          <>
            Submit Enquiry <ArrowUpRight size={16} />
          </>
        )}
      </button>

      <p className="text-[11px] text-[#64748B] text-center m-0">
        Your details are used only to respond to your enquiry. This form does not check eligibility or guarantee approval.
      </p>
    </form>
  )
}

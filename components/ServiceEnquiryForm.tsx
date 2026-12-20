'use client'

import Link from 'next/link'
import { FormEvent, useState } from 'react'
import { ArrowRight, CheckCircle2 } from 'lucide-react'
import BrandLoader from '@/components/ui/BrandLoader'
import { ApiClientError, submitPublicApplication } from '@/lib/api'
import CustomSelect from '@/components/ui/CustomSelect'

const CIBIL_ISSUES = [
  'Loan closed but still showing in open status',
  'Written-off loan account guidance',
  'Settled loan account guidance',
  'Incorrect loan account in report',
  'Incorrect outstanding balance',
  'Incorrect personal information',
  'Incorrect reporting of active account',
  'EMI paid but still showing overdue',
]

interface ServiceEnquiryFormProps {
  serviceId?: string
  serviceSlug: string
  serviceName: string
  categorySlug: string
}

export default function ServiceEnquiryForm({
  serviceId,
  serviceSlug,
  serviceName,
  categorySlug,
}: ServiceEnquiryFormProps) {
  const [fullName, setFullName] = useState('')
  const [mobile, setMobile] = useState('')
  const [email, setEmail] = useState('')
  const [city, setCity] = useState('')
  const [preferredContactTime, setPreferredContactTime] = useState('')
  const [specificDetail, setSpecificDetail] = useState('')
  const [message, setMessage] = useState('')
  const [consent, setConsent] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [referenceId, setReferenceId] = useState('')

  const lowerCat = categorySlug.toLowerCase()
  const isCibil = lowerCat.includes('cibil')
  const isLoan = lowerCat.includes('loan')
  const isInsurance = lowerCat.includes('insurance')

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')

    const phone = mobile.replace(/[\s()+-]/g, '')
    if (!/^\d{10,15}$/.test(phone)) {
      setError('Enter a valid 10 to 15 digit mobile number.')
      return
    }
    if (!consent) {
      setError('Please agree to the Privacy Policy to submit your enquiry.')
      return
    }

    setSubmitting(true)
    try {
      const extraDetails = specificDetail.trim()
        ? {
            [isCibil ? 'cibilIssue' : isLoan ? 'loanRequirement' : isInsurance ? 'insuranceNeed' : 'topic']:
              specificDetail.trim(),
          }
        : undefined

      const res = await submitPublicApplication({
        fullName: fullName.trim(),
        mobile: phone,
        email: email.trim() || undefined,
        service: serviceId || serviceSlug,
        city: city.trim(),
        preferredContactTime: preferredContactTime || undefined,
        message: message.trim() || undefined,
        extraDetails,
        consent: true,
      })

      setReferenceId(res.referenceId)
      setFullName('')
      setMobile('')
      setEmail('')
      setCity('')
      setPreferredContactTime('')
      setSpecificDetail('')
      setMessage('')
      setConsent(false)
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
        role="status"
        className="bg-white border border-[#E5E7EB] rounded-xl p-6 sm:p-8 shadow-sm space-y-4"
      >
        <span className="grid h-11 w-11 place-items-center rounded-full bg-[#00A74F] text-white">
          <CheckCircle2 size={22} />
        </span>
        <h2 className="text-xl sm:text-2xl font-extrabold text-[#172033]">
          Enquiry Received
        </h2>
        <p className="text-sm text-[#687385] leading-relaxed">
          Your <strong>{serviceName}</strong> enquiry has been recorded with reference ID{' '}
          <span className="font-mono font-bold text-[#00A74F]">{referenceId}</span>. An SY Financial Services advisor will contact you shortly.
        </p>
        <div className="pt-2 flex flex-wrap gap-3">
          <Link href="/login" className="button button-primary text-sm">
            Log in &amp; Track Enquiry <ArrowRight size={15} />
          </Link>
          <button
            type="button"
            onClick={() => setReferenceId('')}
            className="button button-outline text-sm"
          >
            Submit Another
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 sm:p-8 shadow-sm">
      <div className="mb-5">
        <h2 className="text-xl sm:text-2xl font-extrabold text-[#172033] leading-snug">
          Submit a {serviceName} Enquiry
        </h2>
        <p className="mt-1.5 text-xs sm:text-sm text-[#687385]">
          No document uploads required now. Our advisor will contact you first to confirm what is needed.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="block">
            <span className="block text-xs font-semibold text-[#172033] mb-1">Full Name *</span>
            <input
              type="text"
              required
              maxLength={100}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
              className="w-full min-h-[42px] px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm text-[#172033] focus:border-[#313490] focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="block text-xs font-semibold text-[#172033] mb-1">Mobile Number *</span>
            <input
              type="tel"
              inputMode="tel"
              required
              maxLength={20}
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="10-digit mobile number"
              className="w-full min-h-[42px] px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm text-[#172033] focus:border-[#313490] focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="block text-xs font-semibold text-[#172033] mb-1">
              Email Address <span className="font-normal text-[#687385]">(Optional)</span>
            </span>
            <input
              type="email"
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full min-h-[42px] px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm text-[#172033] focus:border-[#313490] focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="block text-xs font-semibold text-[#172033] mb-1">City *</span>
            <input
              type="text"
              required
              maxLength={100}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Your city"
              className="w-full min-h-[42px] px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm text-[#172033] focus:border-[#313490] focus:outline-none"
            />
          </label>

          <div className="block">
            <span className="block text-xs font-semibold text-[#172033] mb-1">
              Preferred Contact Time
            </span>
            <CustomSelect
              value={preferredContactTime}
              onChange={setPreferredContactTime}
              clearable
              placeholder="Select a time"
              ariaLabel="Preferred Contact Time"
              options={[
                { value: 'Morning (9 am – 12 pm)', label: 'Morning (9 am – 12 pm)' },
                { value: 'Afternoon (12 pm – 4 pm)', label: 'Afternoon (12 pm – 4 pm)' },
                { value: 'Evening (4 pm – 7 pm)', label: 'Evening (4 pm – 7 pm)' },
              ]}
            />
          </div>

          <div className="block">
            <span className="block text-xs font-semibold text-[#172033] mb-1">
              {isCibil
                ? 'Report Issue (Optional)'
                : isLoan
                  ? 'Indicative Amount / Profile (Optional)'
                  : isInsurance
                    ? 'Cover Type (Optional)'
                    : 'Topic (Optional)'}
            </span>
            {isCibil ? (
              <CustomSelect
                value={specificDetail}
                onChange={setSpecificDetail}
                clearable
                placeholder="Select issue type"
                ariaLabel="Report Issue"
                options={CIBIL_ISSUES.map((issue) => ({
                  value: issue,
                  label: issue,
                }))}
              />
            ) : (
              <input
                type="text"
                maxLength={150}
                value={specificDetail}
                onChange={(e) => setSpecificDetail(e.target.value)}
                placeholder={
                  isLoan
                    ? 'e.g. Salaried / Business, ₹5L'
                    : isInsurance
                      ? 'e.g. Family Floater / Term Plan'
                      : 'Brief topic'
                }
                className="w-full min-h-[48px] px-3.5 py-2 border border-[#E2E8F0] rounded-[12px] text-sm text-[#172B4D] focus:border-[#00A878] focus:outline-none"
              />
            )}
          </div>
        </div>

        <label className="block">
          <span className="block text-xs font-semibold text-[#172033] mb-1">
            Additional Message <span className="font-normal text-[#687385]">(Optional)</span>
          </span>
          <textarea
            rows={3}
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Share a little about what you are looking for"
            className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm text-[#172033] focus:border-[#313490] focus:outline-none"
          />
        </label>

        <label className="flex items-start gap-2.5 text-xs text-[#687385] leading-relaxed cursor-pointer">
          <input
            type="checkbox"
            required
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#313490]"
          />
          <span>
            I agree that SY Financial Services may contact me regarding this enquiry. I have read the{' '}
            <Link href="/privacy" className="text-[#313490] underline underline-offset-2">
              Privacy Policy
            </Link>
            .
          </span>
        </label>

        {error && (
          <p role="alert" className="text-xs font-medium text-[#B52D43]">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="button button-primary w-full disabled:opacity-60"
        >
          {submitting ? (
            <BrandLoader variant="inline" inverted message="Submitting Request..." />
          ) : (
            <>
              Submit Enquiry Request <ArrowRight size={16} />
            </>
          )}
        </button>

        <p className="text-[11px] text-center text-[#687385] m-0">
          This enquiry does not check automated eligibility or guarantee approval. Final decisions rest with the respective lender, insurer, or bureau.
        </p>
      </form>
    </div>
  )
}

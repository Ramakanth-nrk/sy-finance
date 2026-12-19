import { CreditHealthStatus } from '@/lib/api'

export const CREDIT_HEALTH_LEGAL_DISCLAIMER =
  'SY Financial Services provides credit report assistance, consultation and general guidance. SY Financial Services is not a credit bureau and does not independently determine credit scores. Credit information and reports must be obtained through authorised channels with the required customer consent. Credit score changes, removal of accurate information and loan approvals are not guaranteed. Final lending decisions are made solely by the respective banks or financial institutions.'

export const CREDIT_HEALTH_FEE_NOTE =
  'Service fees are charged by SY Financial Services for assistance and consultation. Credit bureau charges, if any, are separate. No credit score improvement or loan approval is guaranteed.'

export const CREDIT_HEALTH_CONSENT_TEXT =
  'I understand that SY Financial Services provides credit report assistance and consultation services. I authorise SY Financial Services to contact me regarding this request. I understand that this service does not guarantee credit score improvement, removal of accurate credit entries, or loan approval.'

export const CREDIT_HEALTH_STATUS_META: Record<
  CreditHealthStatus,
  { label: string; badgeClass: string }
> = {
  NEW: {
    label: 'New Request',
    badgeClass: 'bg-indigo-50 text-[#292D91] border-indigo-200',
  },
  CONTACT_PENDING: {
    label: 'Contact Pending',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  CONTACTED: {
    label: 'Contacted',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  UNDER_REVIEW: {
    label: 'Under Review',
    badgeClass: 'bg-violet-50 text-violet-800 border-violet-200',
  },
  GUIDANCE_PROVIDED: {
    label: 'Guidance Provided',
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  COMPLETED: {
    label: 'Completed',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  CANCELLED: {
    label: 'Cancelled',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
}

export function getCreditHealthStatusMeta(status: CreditHealthStatus) {
  return CREDIT_HEALTH_STATUS_META[status] ?? CREDIT_HEALTH_STATUS_META.NEW
}

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`
}

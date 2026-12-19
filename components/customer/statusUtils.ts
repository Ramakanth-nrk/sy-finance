import { ApplicationStatus } from '@/lib/api'

const STATUS_META: Record<
  ApplicationStatus,
  { label: string; badgeClass: string; description: string }
> = {
  NEW: {
    label: 'New Enquiry',
    badgeClass: 'bg-[#082B51]/10 text-[#082B51] border-[#082B51]/20',
    description: 'Your enquiry has been received by our team.',
  },
  CONTACT_PENDING: {
    label: 'Callback Scheduled',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    description: 'An advisor is preparing to reach out to you.',
  },
  CONTACTED: {
    label: 'Contacted',
    badgeClass: 'bg-[#00A897]/10 text-[#00A897] border-[#00A897]/25',
    description: 'Our team has spoken with you about your enquiry.',
  },
  DOCUMENTS_PENDING: {
    label: 'Requirements Shared',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    description: 'Our team has shared the indicative requirements to prepare offline.',
  },
  DOCUMENTS_RECEIVED: {
    label: 'Requirements Confirmed',
    badgeClass: 'bg-[#00A897]/10 text-[#00A897] border-[#00A897]/25',
    description: 'Our team has confirmed receipt of required information.',
  },
  IN_PROGRESS: {
    label: 'In Progress',
    badgeClass: 'bg-[#00A897]/10 text-[#00A897] border-[#00A897]/25',
    description: 'Your enquiry is actively being assisted by our team.',
  },
  SUBMITTED_TO_PARTNER: {
    label: 'Submitted to Partner',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    description: 'Shared with the relevant financial institution for independent review.',
  },
  COMPLETED: {
    label: 'Completed',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    description: 'This enquiry has been completed.',
  },
  REJECTED: {
    label: 'Closed / Not Proceeded',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    description: 'This enquiry was closed.',
  },
  CANCELLED: {
    label: 'Cancelled',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
    description: 'This enquiry was cancelled.',
  },
}

export function getStatusMeta(status: ApplicationStatus) {
  return STATUS_META[status] ?? STATUS_META.NEW
}

export function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function formatDateTime(dateString: string) {
  return new Date(dateString).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

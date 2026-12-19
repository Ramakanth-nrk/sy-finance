'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, Loader2 } from 'lucide-react'
import {
  addAdvisorApplicationNote,
  ApiClientError,
  createAdvisorFollowUp,
  getAdvisorApplicationDetail,
  StaffApplicationDetail,
  updateAdvisorApplicationStatus,
  updateAdvisorExternalCollection,
  updateAdvisorFollowUp,
} from '@/lib/api'
import ApplicationDetailView from '@/components/staff/ApplicationDetailView'

export default function AdvisorApplicationDetailPage() {
  const params = useParams<{ id: string }>()
  const applicationId = String(params?.id ?? '')

  const [application, setApplication] = useState<StaffApplicationDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadData = useCallback(async () => {
    if (!applicationId) return
    try {
      const res = await getAdvisorApplicationDetail(applicationId)
      setApplication(res.application)
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load application.')
    } finally {
      setLoading(false)
    }
  }, [applicationId])

  useEffect(() => {
    void loadData()
  }, [loadData])

  if (loading) {
    return (
      <div className="fintech-card p-12 flex items-center justify-center gap-3 text-sm font-medium text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-[#00A878]" />
        Loading application...
      </div>
    )
  }

  if (error || !application) {
    return (
      <div className="space-y-4">
        <Link href="/advisor/applications" className="inline-flex items-center gap-2 text-sm font-semibold text-[#14243A] hover:text-[#00A878]">
          <ArrowLeft size={16} /> Back to My Applications
        </Link>
        <div role="alert" className="fintech-card border-red-200 bg-red-50 p-6 text-sm font-medium text-red-800">
          {error || 'Application not found.'}
        </div>
      </div>
    )
  }

  return (
    <ApplicationDetailView
      role="ADVISOR"
      backHref="/advisor/applications"
      application={application}
      onUpdateStatus={async (payload) => {
        await updateAdvisorApplicationStatus(application.id, payload)
        await loadData()
      }}
      onUpdateExternalCollection={async (payload) => {
        await updateAdvisorExternalCollection(application.id, payload)
        await loadData()
      }}
      onAddNote={async (content) => {
        await addAdvisorApplicationNote(application.id, content)
        await loadData()
      }}
      onCreateFollowUp={async (payload) => {
        await createAdvisorFollowUp(application.id, payload)
        await loadData()
      }}
      onUpdateFollowUp={async (followUpId, payload) => {
        await updateAdvisorFollowUp(followUpId, payload)
        await loadData()
      }}
    />
  )
}

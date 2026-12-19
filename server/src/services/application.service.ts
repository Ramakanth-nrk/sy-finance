import crypto from 'node:crypto'
import {
  ApplicationStatus,
  CallOutcome,
  FollowUpStatus,
  NotificationType,
  Prisma,
} from '@prisma/client'
import { prisma } from '../config/db'
import { AppError } from '../utils/AppError'

const TERMINAL_STATUSES = new Set<ApplicationStatus>([
  ApplicationStatus.COMPLETED,
  ApplicationStatus.REJECTED,
  ApplicationStatus.CANCELLED,
])

const ALLOWED_TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  NEW: [
    ApplicationStatus.CONTACT_PENDING,
    ApplicationStatus.CONTACTED,
    ApplicationStatus.DOCUMENTS_PENDING,
    ApplicationStatus.IN_PROGRESS,
    ApplicationStatus.REJECTED,
    ApplicationStatus.CANCELLED,
  ],
  CONTACT_PENDING: [
    ApplicationStatus.CONTACTED,
    ApplicationStatus.DOCUMENTS_PENDING,
    ApplicationStatus.IN_PROGRESS,
    ApplicationStatus.REJECTED,
    ApplicationStatus.CANCELLED,
  ],
  CONTACTED: [
    ApplicationStatus.CONTACT_PENDING,
    ApplicationStatus.DOCUMENTS_PENDING,
    ApplicationStatus.DOCUMENTS_RECEIVED,
    ApplicationStatus.IN_PROGRESS,
    ApplicationStatus.SUBMITTED_TO_PARTNER,
    ApplicationStatus.COMPLETED,
    ApplicationStatus.REJECTED,
    ApplicationStatus.CANCELLED,
  ],
  DOCUMENTS_PENDING: [
    ApplicationStatus.CONTACTED,
    ApplicationStatus.DOCUMENTS_RECEIVED,
    ApplicationStatus.IN_PROGRESS,
    ApplicationStatus.REJECTED,
    ApplicationStatus.CANCELLED,
  ],
  DOCUMENTS_RECEIVED: [
    ApplicationStatus.IN_PROGRESS,
    ApplicationStatus.SUBMITTED_TO_PARTNER,
    ApplicationStatus.COMPLETED,
    ApplicationStatus.REJECTED,
    ApplicationStatus.CANCELLED,
  ],
  IN_PROGRESS: [
    ApplicationStatus.DOCUMENTS_PENDING,
    ApplicationStatus.DOCUMENTS_RECEIVED,
    ApplicationStatus.SUBMITTED_TO_PARTNER,
    ApplicationStatus.COMPLETED,
    ApplicationStatus.REJECTED,
    ApplicationStatus.CANCELLED,
  ],
  SUBMITTED_TO_PARTNER: [
    ApplicationStatus.IN_PROGRESS,
    ApplicationStatus.COMPLETED,
    ApplicationStatus.REJECTED,
    ApplicationStatus.CANCELLED,
  ],
  COMPLETED: [],
  REJECTED: [],
  CANCELLED: [],
}

const CUSTOMER_FRIENDLY_STATUS: Record<ApplicationStatus, string> = {
  NEW: 'Received',
  CONTACT_PENDING: 'Callback Scheduled',
  CONTACTED: 'Contacted by Advisor',
  DOCUMENTS_PENDING: 'Requirements Shared',
  DOCUMENTS_RECEIVED: 'Requirements Confirmed',
  IN_PROGRESS: 'In Progress',
  SUBMITTED_TO_PARTNER: 'Submitted to Financial Partner',
  COMPLETED: 'Completed',
  REJECTED: 'Closed',
  CANCELLED: 'Cancelled',
}

export function isValidStatusTransition(
  from: ApplicationStatus,
  to: ApplicationStatus,
): boolean {
  if (from === to) return false
  if (TERMINAL_STATUSES.has(from)) return false
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false
}

export async function generateUniqueReferenceId(): Promise<string> {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  const datePart = `${y}${m}${d}`
  const prefix = `SY-${datePart}-`

  const countToday = await prisma.application.count({
    where: { referenceId: { startsWith: prefix } },
  })

  for (let offset = 1; offset <= 20; offset++) {
    const seq = String(countToday + offset).padStart(4, '0')
    const candidate = `${prefix}${seq}`
    const exists = await prisma.application.findUnique({
      where: { referenceId: candidate },
      select: { id: true },
    })
    if (!exists) return candidate
  }

  return `${prefix}${crypto.randomInt(1000, 9999)}`
}

export async function getStaffApplicationDetail(applicationId: string) {
  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    select: {
      id: true,
      referenceId: true,
      submittedFormData: true,
      preferredContactTime: true,
      additionalMessage: true,
      currentStatus: true,
      checklistSnapshot: true,
      documentsCollectedExternally: true,
      externalCollectionDate: true,
      externalCollectionNotes: true,
      createdAt: true,
      updatedAt: true,
      customer: {
        select: {
          id: true,
          city: true,
          state: true,
          occupation: true,
          user: {
            select: {
              id: true,
              fullName: true,
              mobile: true,
              email: true,
            },
          },
        },
      },
      service: {
        select: {
          id: true,
          name: true,
          slug: true,
          category: { select: { id: true, name: true } },
        },
      },
      assignments: {
        orderBy: { assignedAt: 'desc' },
        select: {
          id: true,
          isActive: true,
          assignedAt: true,
          unassignedAt: true,
          advisor: {
            select: { id: true, fullName: true, email: true, mobile: true },
          },
          assignedBy: {
            select: { id: true, fullName: true },
          },
        },
      },
      statusHistory: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          fromStatus: true,
          toStatus: true,
          remarks: true,
          createdAt: true,
          changedBy: { select: { id: true, fullName: true, role: true } },
        },
      },
      internalNotes: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          content: true,
          createdAt: true,
          author: { select: { id: true, fullName: true, role: true } },
        },
      },
      followUps: {
        orderBy: { scheduledAt: 'desc' },
        select: {
          id: true,
          scheduledAt: true,
          completedAt: true,
          callDateTime: true,
          callOutcome: true,
          status: true,
          callSummary: true,
          nextSteps: true,
          createdAt: true,
          advisor: { select: { id: true, fullName: true } },
        },
      },
    },
  })

  if (!application) {
    throw new AppError('Application not found', 404)
  }

  return application
}

export async function transitionApplicationStatus(params: {
  applicationId: string
  toStatus: ApplicationStatus
  actorId: string
  remarks?: string
  customerMessage?: string
  ipAddress?: string | null
  userAgent?: string | null
}) {
  const existing = await prisma.application.findUnique({
    where: { id: params.applicationId },
    select: {
      id: true,
      referenceId: true,
      currentStatus: true,
      customer: { select: { userId: true } },
      service: { select: { name: true } },
    },
  })

  if (!existing) {
    throw new AppError('Application not found', 404)
  }

  if (!isValidStatusTransition(existing.currentStatus, params.toStatus)) {
    throw new AppError(
      `Invalid status transition from ${existing.currentStatus} to ${params.toStatus}`,
      400,
    )
  }

  const friendlyLabel = CUSTOMER_FRIENDLY_STATUS[params.toStatus]

  const updated = await prisma.$transaction(async (tx) => {
    const app = await tx.application.update({
      where: { id: existing.id },
      data: { currentStatus: params.toStatus },
      select: { id: true, referenceId: true, currentStatus: true, updatedAt: true },
    })

    await tx.applicationStatusHistory.create({
      data: {
        applicationId: existing.id,
        fromStatus: existing.currentStatus,
        toStatus: params.toStatus,
        changedById: params.actorId,
        remarks: params.customerMessage?.trim() || params.remarks?.trim() || null,
      },
    })

    await tx.notification.create({
      data: {
        userId: existing.customer.userId,
        type: NotificationType.STATUS_CHANGED,
        title: `Enquiry ${existing.referenceId} Updated`,
        message: `Your ${existing.service.name} enquiry status is now: ${friendlyLabel}.`,
        metadata: { applicationId: existing.id, referenceId: existing.referenceId },
      },
    })

    await tx.auditLog.create({
      data: {
        actorId: params.actorId,
        action: 'APPLICATION_STATUS_UPDATED',
        entityType: 'Application',
        entityId: existing.id,
        metadata: {
          fromStatus: existing.currentStatus,
          toStatus: params.toStatus,
        },
        ipAddress: params.ipAddress ?? null,
        userAgent: params.userAgent ?? null,
      },
    })

    return app
  })

  return updated
}

export async function createApplicationNote(params: {
  applicationId: string
  authorId: string
  content: string
  ipAddress?: string | null
  userAgent?: string | null
}) {
  const existing = await prisma.application.findUnique({
    where: { id: params.applicationId },
    select: { id: true },
  })
  if (!existing) {
    throw new AppError('Application not found', 404)
  }

  const note = await prisma.internalNote.create({
    data: {
      applicationId: params.applicationId,
      authorId: params.authorId,
      content: params.content,
    },
    select: {
      id: true,
      content: true,
      createdAt: true,
      author: { select: { id: true, fullName: true, role: true } },
    },
  })

  await prisma.auditLog.create({
    data: {
      actorId: params.authorId,
      action: 'INTERNAL_NOTE_ADDED',
      entityType: 'Application',
      entityId: params.applicationId,
      ipAddress: params.ipAddress ?? null,
      userAgent: params.userAgent ?? null,
    },
  })

  return note
}

export async function createApplicationFollowUp(params: {
  applicationId: string
  advisorId: string
  actorId: string
  scheduledAt: Date
  callDateTime?: Date | null
  callOutcome?: CallOutcome | null
  callSummary?: string | null
  nextSteps?: string | null
  status?: FollowUpStatus
  ipAddress?: string | null
  userAgent?: string | null
}) {
  const existing = await prisma.application.findUnique({
    where: { id: params.applicationId },
    select: { id: true, referenceId: true },
  })
  if (!existing) {
    throw new AppError('Application not found', 404)
  }

  const status = params.status ?? FollowUpStatus.PENDING

  const followUp = await prisma.followUp.create({
    data: {
      applicationId: params.applicationId,
      advisorId: params.advisorId,
      scheduledAt: params.scheduledAt,
      callDateTime: params.callDateTime ?? null,
      callOutcome: params.callOutcome ?? null,
      callSummary: params.callSummary?.trim() || null,
      nextSteps: params.nextSteps?.trim() || null,
      status,
      completedAt: status === FollowUpStatus.COMPLETED ? new Date() : null,
    },
    select: {
      id: true,
      scheduledAt: true,
      completedAt: true,
      callDateTime: true,
      callOutcome: true,
      status: true,
      callSummary: true,
      nextSteps: true,
      createdAt: true,
      advisor: { select: { id: true, fullName: true } },
    },
  })

  if (status === FollowUpStatus.PENDING || status === FollowUpStatus.SCHEDULED) {
    await prisma.notification.create({
      data: {
        userId: params.advisorId,
        type: NotificationType.FOLLOW_UP_REMINDER,
        title: `Follow-up Scheduled (${existing.referenceId})`,
        message: `Follow-up scheduled for ${existing.referenceId}.`,
        metadata: { applicationId: existing.id, referenceId: existing.referenceId },
      },
    })
  }

  await prisma.auditLog.create({
    data: {
      actorId: params.actorId,
      action: 'FOLLOW_UP_CREATED',
      entityType: 'FollowUp',
      entityId: followUp.id,
      metadata: { applicationId: params.applicationId, status },
      ipAddress: params.ipAddress ?? null,
      userAgent: params.userAgent ?? null,
    },
  })

  return followUp
}

export async function updateFollowUpRecord(params: {
  followUpId: string
  actorId: string
  enforceAdvisorId?: string
  status?: FollowUpStatus
  scheduledAt?: Date
  callDateTime?: Date | null
  callOutcome?: CallOutcome | null
  callSummary?: string | null
  nextSteps?: string | null
  ipAddress?: string | null
  userAgent?: string | null
}) {
  const existing = await prisma.followUp.findUnique({
    where: { id: params.followUpId },
    select: { id: true, advisorId: true, status: true },
  })

  if (!existing) {
    throw new AppError('Follow-up not found', 404)
  }

  if (params.enforceAdvisorId && existing.advisorId !== params.enforceAdvisorId) {
    throw new AppError('Forbidden: you can only update your own follow-ups', 403)
  }

  const nextStatus = params.status ?? existing.status

  const updated = await prisma.followUp.update({
    where: { id: existing.id },
    data: {
      ...(params.status ? { status: params.status } : {}),
      ...(params.scheduledAt ? { scheduledAt: params.scheduledAt } : {}),
      ...(params.callDateTime !== undefined ? { callDateTime: params.callDateTime } : {}),
      ...(params.callOutcome !== undefined ? { callOutcome: params.callOutcome } : {}),
      ...(params.callSummary !== undefined ? { callSummary: params.callSummary?.trim() || null } : {}),
      ...(params.nextSteps !== undefined ? { nextSteps: params.nextSteps?.trim() || null } : {}),
      completedAt: nextStatus === FollowUpStatus.COMPLETED ? new Date() : null,
    },
    select: {
      id: true,
      scheduledAt: true,
      completedAt: true,
      callDateTime: true,
      callOutcome: true,
      status: true,
      callSummary: true,
      nextSteps: true,
      advisor: { select: { id: true, fullName: true } },
    },
  })

  await prisma.auditLog.create({
    data: {
      actorId: params.actorId,
      action: 'FOLLOW_UP_UPDATED',
      entityType: 'FollowUp',
      entityId: existing.id,
      metadata: { status: nextStatus },
      ipAddress: params.ipAddress ?? null,
      userAgent: params.userAgent ?? null,
    },
  })

  return updated
}

export async function updateExternalDocumentCollection(params: {
  applicationId: string
  actorId: string
  documentsCollectedExternally: boolean
  externalCollectionDate?: Date | null
  externalCollectionNotes?: string | null
  ipAddress?: string | null
  userAgent?: string | null
}) {
  const existing = await prisma.application.findUnique({
    where: { id: params.applicationId },
    select: { id: true },
  })
  if (!existing) {
    throw new AppError('Application not found', 404)
  }

  const updated = await prisma.application.update({
    where: { id: existing.id },
    data: {
      documentsCollectedExternally: params.documentsCollectedExternally,
      externalCollectionDate: params.documentsCollectedExternally
        ? params.externalCollectionDate ?? new Date()
        : null,
      externalCollectionNotes: params.externalCollectionNotes?.trim() || null,
    },
    select: {
      id: true,
      documentsCollectedExternally: true,
      externalCollectionDate: true,
      externalCollectionNotes: true,
    },
  })

  await prisma.auditLog.create({
    data: {
      actorId: params.actorId,
      action: 'EXTERNAL_COLLECTION_UPDATED',
      entityType: 'Application',
      entityId: existing.id,
      metadata: { documentsCollectedExternally: params.documentsCollectedExternally },
      ipAddress: params.ipAddress ?? null,
      userAgent: params.userAgent ?? null,
    },
  })

  return updated
}

export async function listFollowUpsByFilter(params: {
  filter?: string
  advisorId?: string
}) {
  const now = new Date()
  const startOfToday = new Date(now)
  startOfToday.setHours(0, 0, 0, 0)
  const endOfToday = new Date(now)
  endOfToday.setHours(23, 59, 59, 999)

  const pendingStatuses: FollowUpStatus[] = [
    FollowUpStatus.PENDING,
    FollowUpStatus.SCHEDULED,
  ]

  const where: Prisma.FollowUpWhereInput = {}
  if (params.advisorId) where.advisorId = params.advisorId

  if (params.filter === 'overdue') {
    where.status = { in: pendingStatuses }
    where.scheduledAt = { lt: now }
  } else if (params.filter === 'today') {
    where.status = { in: pendingStatuses }
    where.scheduledAt = { gte: startOfToday, lte: endOfToday }
  } else if (params.filter === 'upcoming') {
    where.status = { in: pendingStatuses }
    where.scheduledAt = { gt: endOfToday }
  }

  return prisma.followUp.findMany({
    where,
    orderBy: { scheduledAt: 'asc' },
    take: 100,
    select: {
      id: true,
      scheduledAt: true,
      completedAt: true,
      callDateTime: true,
      callOutcome: true,
      status: true,
      callSummary: true,
      nextSteps: true,
      advisor: { select: { id: true, fullName: true } },
      application: {
        select: {
          id: true,
          referenceId: true,
          currentStatus: true,
          customer: { select: { user: { select: { fullName: true, mobile: true } } } },
          service: { select: { name: true } },
        },
      },
    },
  })
}

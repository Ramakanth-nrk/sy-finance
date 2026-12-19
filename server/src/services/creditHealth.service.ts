import crypto from 'node:crypto'
import {
  CreditHealthContactMethod,
  CreditHealthPaymentStatus,
  CreditHealthStatus,
  NotificationType,
  Prisma,
  Role,
} from '@prisma/client'
import { prisma } from '../config/db'
import { AppError } from '../utils/AppError'

export const DEFAULT_CREDIT_HEALTH_SERVICES = [
  {
    name: 'Credit Report Review',
    slug: 'credit-report-review',
    description: 'Get assistance understanding the information in your credit report.',
    price: 399,
    displayOrder: 1,
    isActive: true,
  },
  {
    name: 'Credit Improvement Guidance',
    slug: 'credit-improvement-guidance',
    description:
      'Receive personalised guidance on responsible credit habits and understanding factors that may affect your credit profile.',
    price: 999,
    displayOrder: 2,
    isActive: true,
  },
  {
    name: 'Credit Report Dispute Guidance',
    slug: 'credit-report-dispute-guidance',
    description:
      'Get assistance understanding the process for raising disputes about inaccurate credit report entries.',
    price: 499,
    displayOrder: 3,
    isActive: true,
  },
  {
    name: 'Credit Health Consultation',
    slug: 'credit-health-consultation',
    description: 'Speak with an advisor about your credit-related questions.',
    price: 299,
    displayOrder: 4,
    isActive: true,
  },
] as const

export const CUSTOMER_CREDIT_HEALTH_SELECT = {
  id: true,
  referenceNumber: true,
  serviceId: true,
  serviceNameSnapshot: true,
  servicePriceSnapshot: true,
  paymentStatus: true,
  fullName: true,
  mobile: true,
  email: true,
  preferredContactMethod: true,
  preferredContactTime: true,
  customerDescription: true,
  consentAccepted: true,
  consentAcceptedAt: true,
  status: true,
  advisorResponse: true,
  statusTimeline: true,
  createdAt: true,
  updatedAt: true,
  completedAt: true,
  service: {
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      price: true,
    },
  },
  assignedAdvisor: {
    select: {
      id: true,
      fullName: true,
    },
  },
} satisfies Prisma.CreditHealthRequestSelect

export const STAFF_CREDIT_HEALTH_SELECT = {
  ...CUSTOMER_CREDIT_HEALTH_SELECT,
  customerId: true,
  assignedAdvisorId: true,
  internalNotes: true,
  customer: {
    select: {
      id: true,
      city: true,
      state: true,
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
} satisfies Prisma.CreditHealthRequestSelect

export interface CreditHealthTimelineEntry {
  status: CreditHealthStatus
  note?: string | null
  changedAt: string
  actorRole: string
}

export async function generateUniqueCreditHealthRef(): Promise<string> {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  const datePart = `${y}${m}${d}`

  for (let attempt = 0; attempt < 10; attempt++) {
    const suffix = crypto.randomInt(1000, 9999)
    const ref = `CH-${datePart}-${suffix}`
    const existing = await prisma.creditHealthRequest.findUnique({
      where: { referenceNumber: ref },
      select: { id: true },
    })
    if (!existing) return ref
  }

  return `CH-${datePart}-${Date.now().toString().slice(-6)}`
}

export function parseTimeline(raw: Prisma.JsonValue | null | undefined): CreditHealthTimelineEntry[] {
  if (!Array.isArray(raw)) return []
  return raw as unknown as CreditHealthTimelineEntry[]
}

export async function ensureCreditHealthServicesSeeded(): Promise<void> {
  const count = await prisma.creditHealthService.count()
  if (count > 0) return

  await prisma.creditHealthService.createMany({
    data: DEFAULT_CREDIT_HEALTH_SERVICES.map((svc) => ({ ...svc })),
    skipDuplicates: true,
  })
}

export async function createCreditHealthRequestRecord(params: {
  customerProfileId: string
  actorUserId: string
  serviceId: string
  fullName: string
  mobile: string
  email?: string | null
  preferredContactMethod: CreditHealthContactMethod
  preferredContactTime?: string | null
  customerDescription: string
  consentAccepted: boolean
  ipAddress?: string | null
  userAgent?: string | null
}) {
  if (!params.consentAccepted) {
    throw new AppError('Customer consent is required before submitting a request', 400)
  }

  const service = await prisma.creditHealthService.findUnique({
    where: { id: params.serviceId },
  })
  if (!service || !service.isActive) {
    throw new AppError('Selected Credit Health service is not available', 404)
  }

  const referenceNumber = await generateUniqueCreditHealthRef()
  const now = new Date()
  const initialTimeline: CreditHealthTimelineEntry[] = [
    {
      status: CreditHealthStatus.NEW,
      note: 'Credit Health request submitted by customer.',
      changedAt: now.toISOString(),
      actorRole: Role.CUSTOMER,
    },
  ]

  return prisma.$transaction(async (tx) => {
    const created = await tx.creditHealthRequest.create({
      data: {
        referenceNumber,
        customerId: params.customerProfileId,
        serviceId: service.id,
        serviceNameSnapshot: service.name,
        servicePriceSnapshot: service.price,
        paymentStatus: CreditHealthPaymentStatus.NOT_REQUIRED,
        fullName: params.fullName,
        mobile: params.mobile,
        email: params.email || null,
        preferredContactMethod: params.preferredContactMethod,
        preferredContactTime: params.preferredContactTime || null,
        customerDescription: params.customerDescription,
        consentAccepted: true,
        consentAcceptedAt: now,
        status: CreditHealthStatus.NEW,
        statusTimeline: initialTimeline as unknown as Prisma.InputJsonValue,
      },
      select: CUSTOMER_CREDIT_HEALTH_SELECT,
    })

    const admins = await tx.user.findMany({
      where: { role: Role.SUPER_ADMIN, isActive: true },
      select: { id: true },
    })

    if (admins.length > 0) {
      await tx.notification.createMany({
        data: admins.map((admin) => ({
          userId: admin.id,
          type: NotificationType.CREDIT_HEALTH_REQUEST,
          title: `New Credit Health Request (${referenceNumber})`,
          message: `${params.fullName} requested ${service.name}.`,
          metadata: {
            creditHealthRequestId: created.id,
            referenceNumber,
            serviceName: service.name,
          },
        })),
      })
    }

    await tx.auditLog.create({
      data: {
        actorId: params.actorUserId,
        action: 'CREDIT_HEALTH_REQUEST_CREATED',
        entityType: 'CreditHealthRequest',
        entityId: created.id,
        metadata: {
          referenceNumber,
          serviceId: service.id,
          servicePriceSnapshot: service.price,
        },
        ipAddress: params.ipAddress ?? null,
        userAgent: params.userAgent ?? null,
      },
    })

    return created
  })
}

export async function updateCreditHealthStatusRecord(params: {
  requestId: string
  actorUserId: string
  actorRole: Role
  status: CreditHealthStatus
  customerNote?: string | null
  ipAddress?: string | null
  userAgent?: string | null
}) {
  const existing = await prisma.creditHealthRequest.findUnique({
    where: { id: params.requestId },
    include: {
      customer: {
        select: { userId: true },
      },
    },
  })

  if (!existing) {
    throw new AppError('Credit Health request not found', 404)
  }

  if (params.actorRole === Role.ADVISOR) {
    if (existing.assignedAdvisorId !== params.actorUserId) {
      throw new AppError('Forbidden: request is not assigned to you', 403)
    }
    const advisorAllowed = new Set<CreditHealthStatus>([
      CreditHealthStatus.CONTACT_PENDING,
      CreditHealthStatus.CONTACTED,
      CreditHealthStatus.UNDER_REVIEW,
      CreditHealthStatus.GUIDANCE_PROVIDED,
      CreditHealthStatus.COMPLETED,
    ])
    if (!advisorAllowed.has(params.status)) {
      throw new AppError('Advisors cannot set this status', 403)
    }
  }

  const timeline = parseTimeline(existing.statusTimeline)
  const now = new Date()
  timeline.push({
    status: params.status,
    note: params.customerNote?.trim() || null,
    changedAt: now.toISOString(),
    actorRole: params.actorRole,
  })

  const shouldNotifyCustomer =
    params.status === CreditHealthStatus.CONTACTED ||
    params.status === CreditHealthStatus.GUIDANCE_PROVIDED ||
    params.status === CreditHealthStatus.COMPLETED

  return prisma.$transaction(async (tx) => {
    const updated = await tx.creditHealthRequest.update({
      where: { id: existing.id },
      data: {
        status: params.status,
        completedAt: params.status === CreditHealthStatus.COMPLETED ? now : existing.completedAt,
        statusTimeline: timeline as unknown as Prisma.InputJsonValue,
      },
      select: STAFF_CREDIT_HEALTH_SELECT,
    })

    if (shouldNotifyCustomer && existing.customer.userId) {
      const statusLabel = params.status.replaceAll('_', ' ')
      await tx.notification.create({
        data: {
          userId: existing.customer.userId,
          type: NotificationType.CREDIT_HEALTH_UPDATED,
          title: `Credit Health Update (${existing.referenceNumber})`,
          message: `Your ${existing.serviceNameSnapshot} request status is now ${statusLabel}.`,
          metadata: {
            creditHealthRequestId: existing.id,
            referenceNumber: existing.referenceNumber,
            status: params.status,
          },
        },
      })
    }

    await tx.auditLog.create({
      data: {
        actorId: params.actorUserId,
        action: 'CREDIT_HEALTH_STATUS_UPDATED',
        entityType: 'CreditHealthRequest',
        entityId: existing.id,
        metadata: {
          fromStatus: existing.status,
          toStatus: params.status,
        },
        ipAddress: params.ipAddress ?? null,
        userAgent: params.userAgent ?? null,
      },
    })

    return updated
  })
}

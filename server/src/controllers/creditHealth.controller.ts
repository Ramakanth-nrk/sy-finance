import { NextFunction, Request, Response } from 'express'
import {
  CreditHealthContactMethod,
  CreditHealthStatus,
  NotificationType,
  Prisma,
  Role,
} from '@prisma/client'
import { z } from 'zod'
import { prisma } from '../config/db'
import {
  createCreditHealthRequestRecord,
  CUSTOMER_CREDIT_HEALTH_SELECT,
  ensureCreditHealthServicesSeeded,
  parseTimeline,
  STAFF_CREDIT_HEALTH_SELECT,
  updateCreditHealthStatusRecord,
} from '../services/creditHealth.service'
import { AppError } from '../utils/AppError'

const createRequestSchema = z.object({
  serviceId: z.string().uuid('Please select a valid Credit Health service'),
  fullName: z.string().trim().min(2).max(100),
  mobile: z.string().trim().min(10).max(20),
  email: z.string().trim().email().max(254).optional().or(z.literal('')).nullable(),
  preferredContactMethod: z.nativeEnum(CreditHealthContactMethod).default(CreditHealthContactMethod.CALL),
  preferredContactTime: z.string().trim().max(80).optional().nullable(),
  customerDescription: z.string().trim().min(10, 'Please describe your concern (at least 10 characters)').max(2000),
  consentAccepted: z.literal(true, {
    errorMap: () => ({ message: 'Consent must be accepted before submitting' }),
  }),
})

const updateStatusSchema = z.object({
  status: z.nativeEnum(CreditHealthStatus),
  customerNote: z.string().trim().max(500).optional().nullable(),
})

const assignAdvisorSchema = z.object({
  advisorId: z.string().uuid().nullable(),
})

const addNoteSchema = z.object({
  note: z.string().trim().min(2).max(2000),
})

const updateResponseSchema = z.object({
  advisorResponse: z.string().trim().min(5, 'Response must be at least 5 characters').max(3000),
  markGuidanceProvided: z.boolean().optional(),
})

const createServiceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().min(5).max(1000),
  price: z.number().int().min(0).max(100000),
  displayOrder: z.number().int().min(0).max(1000).default(0),
  isActive: z.boolean().default(true),
})

const updateServiceSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().min(5).max(1000).optional(),
  price: z.number().int().min(0).max(100000).optional(),
  displayOrder: z.number().int().min(0).max(1000).optional(),
  isActive: z.boolean().optional(),
})

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)
}

/* ─────────────────────────── CUSTOMER ENDPOINTS ─────────────────────────── */

export async function getCustomerCreditHealthServices(
  _req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    await ensureCreditHealthServicesSeeded()
    const services = await prisma.creditHealthService.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
    })
    res.json({ success: true, services })
  } catch (err) {
    next(err)
  }
}

export async function createCustomerCreditHealthRequest(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.user?.customerProfile) {
      throw new AppError('Customer profile required', 403)
    }

    const parsed = createRequestSchema.safeParse(req.body)
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'Invalid request payload', 400)
    }

    const requestRecord = await createCreditHealthRequestRecord({
      customerProfileId: req.user.customerProfile.id,
      actorUserId: req.user.id,
      serviceId: parsed.data.serviceId,
      fullName: parsed.data.fullName,
      mobile: parsed.data.mobile,
      email: parsed.data.email || null,
      preferredContactMethod: parsed.data.preferredContactMethod,
      preferredContactTime: parsed.data.preferredContactTime || null,
      customerDescription: parsed.data.customerDescription,
      consentAccepted: parsed.data.consentAccepted,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    })

    res.status(201).json({ success: true, request: requestRecord })
  } catch (err) {
    next(err)
  }
}

export async function getCustomerCreditHealthRequests(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.user?.customerProfile) {
      throw new AppError('Customer profile required', 403)
    }

    const requests = await prisma.creditHealthRequest.findMany({
      where: { customerId: req.user.customerProfile.id },
      orderBy: { createdAt: 'desc' },
      select: CUSTOMER_CREDIT_HEALTH_SELECT,
    })

    res.json({ success: true, requests })
  } catch (err) {
    next(err)
  }
}

export async function getCustomerCreditHealthRequestDetail(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const requestRecord = await prisma.creditHealthRequest.findUnique({
      where: { id: String(req.params.id) },
      select: CUSTOMER_CREDIT_HEALTH_SELECT,
    })
    if (!requestRecord) {
      throw new AppError('Credit Health request not found', 404)
    }
    res.json({ success: true, request: requestRecord })
  } catch (err) {
    next(err)
  }
}

/* ─────────────────────────── SUPER ADMIN ENDPOINTS ─────────────────────────── */

export async function getAdminCreditHealthRequests(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    await ensureCreditHealthServicesSeeded()

    const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
    const statusParam = typeof req.query.status === 'string' ? req.query.status.trim() : ''
    const serviceId = typeof req.query.serviceId === 'string' ? req.query.serviceId.trim() : ''
    const dateFrom = typeof req.query.dateFrom === 'string' ? req.query.dateFrom.trim() : ''
    const dateTo = typeof req.query.dateTo === 'string' ? req.query.dateTo.trim() : ''
    const page = Math.max(1, Number(req.query.page) || 1)
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10))

    const where: Prisma.CreditHealthRequestWhereInput = {}
    if (search) {
      where.OR = [
        { referenceNumber: { contains: search, mode: 'insensitive' } },
        { fullName: { contains: search, mode: 'insensitive' } },
        { mobile: { contains: search, mode: 'insensitive' } },
      ]
    }
    if (statusParam && Object.values(CreditHealthStatus).includes(statusParam as CreditHealthStatus)) {
      where.status = statusParam as CreditHealthStatus
    }
    if (serviceId) {
      where.serviceId = serviceId
    }
    if (dateFrom || dateTo) {
      where.createdAt = {}
      if (dateFrom) where.createdAt.gte = new Date(`${dateFrom}T00:00:00.000Z`)
      if (dateTo) where.createdAt.lte = new Date(`${dateTo}T23:59:59.999Z`)
    }

    const [
      total,
      requests,
      totalAll,
      newCount,
      awaitingContactCount,
      underReviewCount,
      completedCount,
      services,
      advisors,
    ] = await Promise.all([
      prisma.creditHealthRequest.count({ where }),
      prisma.creditHealthRequest.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: STAFF_CREDIT_HEALTH_SELECT,
      }),
      prisma.creditHealthRequest.count(),
      prisma.creditHealthRequest.count({ where: { status: CreditHealthStatus.NEW } }),
      prisma.creditHealthRequest.count({ where: { status: CreditHealthStatus.CONTACT_PENDING } }),
      prisma.creditHealthRequest.count({ where: { status: CreditHealthStatus.UNDER_REVIEW } }),
      prisma.creditHealthRequest.count({ where: { status: CreditHealthStatus.COMPLETED } }),
      prisma.creditHealthService.findMany({
        orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
        select: { id: true, name: true, price: true },
      }),
      prisma.user.findMany({
        where: { role: Role.ADVISOR, isActive: true },
        orderBy: { fullName: 'asc' },
        select: { id: true, fullName: true },
      }),
    ])

    res.json({
      success: true,
      stats: {
        totalRequests: totalAll,
        newRequests: newCount,
        awaitingContact: awaitingContactCount,
        underReview: underReviewCount,
        completed: completedCount,
      },
      requests,
      filters: { services, advisors },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    })
  } catch (err) {
    next(err)
  }
}

export async function getAdminCreditHealthRequestDetail(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id)
    const [requestRecord, auditLogs] = await Promise.all([
      prisma.creditHealthRequest.findUnique({
        where: { id },
        select: STAFF_CREDIT_HEALTH_SELECT,
      }),
      prisma.auditLog.findMany({
        where: { entityType: 'CreditHealthRequest', entityId: id },
        orderBy: { createdAt: 'desc' },
        take: 30,
        select: {
          id: true,
          action: true,
          metadata: true,
          createdAt: true,
          actor: { select: { id: true, fullName: true, role: true } },
        },
      }),
    ])

    if (!requestRecord) {
      throw new AppError('Credit Health request not found', 404)
    }

    res.json({ success: true, request: requestRecord, auditLogs })
  } catch (err) {
    next(err)
  }
}

export async function updateAdminCreditHealthStatus(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const parsed = updateStatusSchema.safeParse(req.body)
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'Invalid status payload', 400)
    }

    const updated = await updateCreditHealthStatusRecord({
      requestId: String(req.params.id),
      actorUserId: req.user!.id,
      actorRole: Role.SUPER_ADMIN,
      status: parsed.data.status,
      customerNote: parsed.data.customerNote,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    })

    res.json({ success: true, request: updated })
  } catch (err) {
    next(err)
  }
}

export async function assignAdminCreditHealthAdvisor(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const parsed = assignAdvisorSchema.safeParse(req.body)
    if (!parsed.success) {
      throw new AppError('Invalid advisor assignment payload', 400)
    }

    const id = String(req.params.id)
    const existing = await prisma.creditHealthRequest.findUnique({
      where: { id },
      select: { id: true, referenceNumber: true, serviceNameSnapshot: true, assignedAdvisorId: true },
    })
    if (!existing) {
      throw new AppError('Credit Health request not found', 404)
    }

    const nextAdvisorId = parsed.data.advisorId
    if (nextAdvisorId) {
      const advisor = await prisma.user.findFirst({
        where: { id: nextAdvisorId, role: Role.ADVISOR, isActive: true },
        select: { id: true },
      })
      if (!advisor) {
        throw new AppError('Selected advisor is invalid or inactive', 400)
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.creditHealthRequest.update({
        where: { id },
        data: { assignedAdvisorId: nextAdvisorId },
        select: STAFF_CREDIT_HEALTH_SELECT,
      })

      if (nextAdvisorId) {
        await tx.notification.create({
          data: {
            userId: nextAdvisorId,
            type: NotificationType.CREDIT_HEALTH_ASSIGNED,
            title: `Credit Health Assigned (${existing.referenceNumber})`,
            message: `You have been assigned a ${existing.serviceNameSnapshot} request.`,
            metadata: {
              creditHealthRequestId: existing.id,
              referenceNumber: existing.referenceNumber,
            },
          },
        })
      }

      await tx.auditLog.create({
        data: {
          actorId: req.user!.id,
          action: 'CREDIT_HEALTH_REQUEST_ASSIGNED',
          entityType: 'CreditHealthRequest',
          entityId: existing.id,
          metadata: {
            previousAdvisorId: existing.assignedAdvisorId,
            assignedAdvisorId: nextAdvisorId,
          },
          ipAddress: req.ip ?? null,
          userAgent: req.get('user-agent') ?? null,
        },
      })

      return saved
    })

    res.json({ success: true, request: updated })
  } catch (err) {
    next(err)
  }
}

export async function addAdminCreditHealthNote(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const parsed = addNoteSchema.safeParse(req.body)
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'Invalid note', 400)
    }

    const id = String(req.params.id)
    const existing = await prisma.creditHealthRequest.findUnique({
      where: { id },
      select: { id: true, internalNotes: true },
    })
    if (!existing) {
      throw new AppError('Credit Health request not found', 404)
    }

    const timestamp = new Date().toISOString()
    const entry = `[${timestamp}] ${req.user!.fullName}: ${parsed.data.note}`
    const combined = existing.internalNotes ? `${existing.internalNotes}\n${entry}` : entry

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.creditHealthRequest.update({
        where: { id },
        data: { internalNotes: combined },
        select: STAFF_CREDIT_HEALTH_SELECT,
      })

      await tx.auditLog.create({
        data: {
          actorId: req.user!.id,
          action: 'CREDIT_HEALTH_INTERNAL_NOTE_ADDED',
          entityType: 'CreditHealthRequest',
          entityId: id,
          ipAddress: req.ip ?? null,
          userAgent: req.get('user-agent') ?? null,
        },
      })

      return saved
    })

    res.json({ success: true, request: updated })
  } catch (err) {
    next(err)
  }
}

export async function getAdminCreditHealthServices(
  _req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    await ensureCreditHealthServicesSeeded()
    const services = await prisma.creditHealthService.findMany({
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        _count: { select: { requests: true } },
      },
    })
    res.json({ success: true, services })
  } catch (err) {
    next(err)
  }
}

export async function createAdminCreditHealthService(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const parsed = createServiceSchema.safeParse(req.body)
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'Invalid service payload', 400)
    }

    const slug = slugify(parsed.data.slug || parsed.data.name)
    if (!slug) {
      throw new AppError('Valid service name or slug is required', 400)
    }

    const created = await prisma.$transaction(async (tx) => {
      const svc = await tx.creditHealthService.create({
        data: {
          name: parsed.data.name,
          slug,
          description: parsed.data.description,
          price: parsed.data.price,
          displayOrder: parsed.data.displayOrder,
          isActive: parsed.data.isActive,
        },
      })

      await tx.auditLog.create({
        data: {
          actorId: req.user!.id,
          action: 'CREDIT_HEALTH_SERVICE_CREATED',
          entityType: 'CreditHealthService',
          entityId: svc.id,
          metadata: { name: svc.name, price: svc.price },
          ipAddress: req.ip ?? null,
          userAgent: req.get('user-agent') ?? null,
        },
      })

      return svc
    })

    res.status(201).json({ success: true, service: created })
  } catch (err) {
    next(err)
  }
}

export async function updateAdminCreditHealthService(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const parsed = updateServiceSchema.safeParse(req.body)
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'Invalid service update', 400)
    }

    const id = String(req.params.id)
    const existing = await prisma.creditHealthService.findUnique({ where: { id } })
    if (!existing) {
      throw new AppError('Credit Health service not found', 404)
    }

    const updated = await prisma.$transaction(async (tx) => {
      const svc = await tx.creditHealthService.update({
        where: { id },
        data: {
          ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
          ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
          ...(parsed.data.price !== undefined ? { price: parsed.data.price } : {}),
          ...(parsed.data.displayOrder !== undefined ? { displayOrder: parsed.data.displayOrder } : {}),
          ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
        },
      })

      await tx.auditLog.create({
        data: {
          actorId: req.user!.id,
          action: 'CREDIT_HEALTH_SERVICE_UPDATED',
          entityType: 'CreditHealthService',
          entityId: svc.id,
          metadata: {
            previousPrice: existing.price,
            newPrice: svc.price,
            isActive: svc.isActive,
          },
          ipAddress: req.ip ?? null,
          userAgent: req.get('user-agent') ?? null,
        },
      })

      return svc
    })

    res.json({ success: true, service: updated })
  } catch (err) {
    next(err)
  }
}

/* ─────────────────────────── ADVISOR ENDPOINTS ─────────────────────────── */

export async function getAdvisorCreditHealthRequests(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const statusParam = typeof req.query.status === 'string' ? req.query.status.trim() : ''
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''

    const where: Prisma.CreditHealthRequestWhereInput = {
      assignedAdvisorId: req.user!.id,
    }
    if (statusParam && Object.values(CreditHealthStatus).includes(statusParam as CreditHealthStatus)) {
      where.status = statusParam as CreditHealthStatus
    }
    if (search) {
      where.OR = [
        { referenceNumber: { contains: search, mode: 'insensitive' } },
        { fullName: { contains: search, mode: 'insensitive' } },
        { mobile: { contains: search, mode: 'insensitive' } },
      ]
    }

    const requests = await prisma.creditHealthRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: STAFF_CREDIT_HEALTH_SELECT,
    })

    res.json({ success: true, requests })
  } catch (err) {
    next(err)
  }
}

export async function getAdvisorCreditHealthRequestDetail(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const requestRecord = await prisma.creditHealthRequest.findUnique({
      where: { id: String(req.params.id) },
      select: STAFF_CREDIT_HEALTH_SELECT,
    })

    if (!requestRecord) {
      throw new AppError('Credit Health request not found', 404)
    }

    if (requestRecord.assignedAdvisorId !== req.user!.id) {
      throw new AppError('Forbidden: you do not have access to this Credit Health request', 403)
    }

    res.json({ success: true, request: requestRecord })
  } catch (err) {
    next(err)
  }
}

export async function updateAdvisorCreditHealthStatus(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const parsed = updateStatusSchema.safeParse(req.body)
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'Invalid status payload', 400)
    }

    const updated = await updateCreditHealthStatusRecord({
      requestId: String(req.params.id),
      actorUserId: req.user!.id,
      actorRole: Role.ADVISOR,
      status: parsed.data.status,
      customerNote: parsed.data.customerNote,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    })

    res.json({ success: true, request: updated })
  } catch (err) {
    next(err)
  }
}

export async function updateAdvisorCreditHealthResponse(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const parsed = updateResponseSchema.safeParse(req.body)
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'Invalid response payload', 400)
    }

    const id = String(req.params.id)
    const existing = await prisma.creditHealthRequest.findUnique({
      where: { id },
      include: { customer: { select: { userId: true } } },
    })
    if (!existing) {
      throw new AppError('Credit Health request not found', 404)
    }
    if (existing.assignedAdvisorId !== req.user!.id) {
      throw new AppError('Forbidden: request is not assigned to you', 403)
    }

    const nextStatus = parsed.data.markGuidanceProvided
      ? CreditHealthStatus.GUIDANCE_PROVIDED
      : existing.status

    const timeline = parseTimeline(existing.statusTimeline)
    const now = new Date()
    timeline.push({
      status: nextStatus,
      note: 'Advisor provided customer-visible guidance.',
      changedAt: now.toISOString(),
      actorRole: Role.ADVISOR,
    })

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.creditHealthRequest.update({
        where: { id },
        data: {
          advisorResponse: parsed.data.advisorResponse,
          status: nextStatus,
          statusTimeline: timeline as unknown as Prisma.InputJsonValue,
        },
        select: STAFF_CREDIT_HEALTH_SELECT,
      })

      if (existing.customer.userId) {
        await tx.notification.create({
          data: {
            userId: existing.customer.userId,
            type: NotificationType.CREDIT_HEALTH_UPDATED,
            title: `Advisor Guidance Added (${existing.referenceNumber})`,
            message: `Your advisor has shared an update on your ${existing.serviceNameSnapshot} request.`,
            metadata: {
              creditHealthRequestId: existing.id,
              referenceNumber: existing.referenceNumber,
            },
          },
        })
      }

      await tx.auditLog.create({
        data: {
          actorId: req.user!.id,
          action: 'CREDIT_HEALTH_RESPONSE_UPDATED',
          entityType: 'CreditHealthRequest',
          entityId: existing.id,
          metadata: { status: nextStatus },
          ipAddress: req.ip ?? null,
          userAgent: req.get('user-agent') ?? null,
        },
      })

      return saved
    })

    res.json({ success: true, request: updated })
  } catch (err) {
    next(err)
  }
}

export async function addAdvisorCreditHealthNote(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const parsed = addNoteSchema.safeParse(req.body)
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'Invalid note', 400)
    }

    const id = String(req.params.id)
    const existing = await prisma.creditHealthRequest.findUnique({
      where: { id },
      select: { id: true, assignedAdvisorId: true, internalNotes: true },
    })
    if (!existing) {
      throw new AppError('Credit Health request not found', 404)
    }
    if (existing.assignedAdvisorId !== req.user!.id) {
      throw new AppError('Forbidden: request is not assigned to you', 403)
    }

    const timestamp = new Date().toISOString()
    const entry = `[${timestamp}] ${req.user!.fullName}: ${parsed.data.note}`
    const combined = existing.internalNotes ? `${existing.internalNotes}\n${entry}` : entry

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.creditHealthRequest.update({
        where: { id },
        data: { internalNotes: combined },
        select: STAFF_CREDIT_HEALTH_SELECT,
      })

      await tx.auditLog.create({
        data: {
          actorId: req.user!.id,
          action: 'CREDIT_HEALTH_INTERNAL_NOTE_ADDED',
          entityType: 'CreditHealthRequest',
          entityId: id,
          ipAddress: req.ip ?? null,
          userAgent: req.get('user-agent') ?? null,
        },
      })

      return saved
    })

    res.json({ success: true, request: updated })
  } catch (err) {
    next(err)
  }
}

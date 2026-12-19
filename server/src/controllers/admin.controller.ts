import bcrypt from 'bcryptjs'
import { NextFunction, Request, Response } from 'express'
import {
  ApplicationStatus,
  CallOutcome,
  FollowUpStatus,
  NotificationType,
  Prisma,
  Role,
} from '@prisma/client'
import { z } from 'zod'
import { prisma } from '../config/db'
import {
  createApplicationFollowUp,
  createApplicationNote,
  getStaffApplicationDetail,
  listFollowUpsByFilter,
  transitionApplicationStatus,
  updateExternalDocumentCollection,
  updateFollowUpRecord,
} from '../services/application.service'
import { AppError } from '../utils/AppError'
import { normalizeMobile } from '../utils/crypto'

const createAdvisorSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(100),
  email: z.string().trim().email('Valid email is required').max(254),
  mobile: z.string().min(10, 'Valid mobile number is required').max(20),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
  employeeCode: z.string().trim().max(50).optional().or(z.literal('')),
  designation: z.string().trim().max(100).optional().or(z.literal('')),
  department: z.string().trim().max(100).optional().or(z.literal('')),
  isActive: z.boolean().optional().default(true),
  serviceIds: z.array(z.string().uuid()).optional().default([]),
})

const updateAdvisorSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().max(254).optional(),
  mobile: z.string().min(10).max(20).optional(),
  password: z.string().min(8).max(100).optional().or(z.literal('')),
  employeeCode: z.string().trim().max(50).nullable().optional().or(z.literal('')),
  designation: z.string().trim().max(100).nullable().optional().or(z.literal('')),
  department: z.string().trim().max(100).nullable().optional().or(z.literal('')),
  isAvailable: z.boolean().optional(),
})

const updateAdvisorStatusSchema = z.object({
  isActive: z.boolean(),
})

const updateAdvisorServicesSchema = z.object({
  serviceIds: z.array(z.string().uuid()),
})

const assignApplicationSchema = z.object({
  advisorId: z.string().uuid().nullable(),
})

const updateStatusSchema = z.object({
  status: z.nativeEnum(ApplicationStatus),
  remarks: z.string().trim().max(500).optional(),
  customerMessage: z.string().trim().max(500).optional(),
})

const addNoteSchema = z.object({
  content: z.string().trim().min(1, 'Note content is required').max(2000),
})

const createFollowUpSchema = z.object({
  advisorId: z.string().uuid().optional(),
  scheduledAt: z.string().datetime({ message: 'Valid scheduled date/time is required' }),
  callDateTime: z.string().datetime().optional().nullable(),
  callOutcome: z.nativeEnum(CallOutcome).optional().nullable(),
  callSummary: z.string().trim().max(1000).optional().nullable(),
  nextSteps: z.string().trim().max(1000).optional().nullable(),
  status: z.nativeEnum(FollowUpStatus).optional(),
})

const updateFollowUpSchema = z.object({
  status: z.nativeEnum(FollowUpStatus).optional(),
  scheduledAt: z.string().datetime().optional(),
  callDateTime: z.string().datetime().optional().nullable(),
  callOutcome: z.nativeEnum(CallOutcome).optional().nullable(),
  callSummary: z.string().trim().max(1000).optional().nullable(),
  nextSteps: z.string().trim().max(1000).optional().nullable(),
})

const externalCollectionSchema = z.object({
  documentsCollectedExternally: z.boolean(),
  externalCollectionDate: z.string().datetime().optional().nullable(),
  externalCollectionNotes: z.string().trim().max(1000).optional().nullable(),
})

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

const createCategorySchema = z.object({
  name: z.string().trim().min(2, 'Category name is required').max(100),
  slug: z.string().trim().max(120).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  displayOrder: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional().default(true),
})

const updateCategorySchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  slug: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  displayOrder: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
})

const createServiceSchema = z.object({
  categoryId: z.string().uuid('Valid category is required'),
  name: z.string().trim().min(2, 'Service name is required').max(120),
  slug: z.string().trim().max(140).optional(),
  shortDescription: z.string().trim().min(5, 'Short description is required').max(300),
  detailedDescription: z.string().trim().max(2000).optional().nullable(),
  icon: z.string().trim().max(50).optional().nullable(),
  displayOrder: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional().default(true),
})

const updateServiceSchema = z.object({
  categoryId: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(120).optional(),
  slug: z.string().trim().min(2).max(140).optional(),
  shortDescription: z.string().trim().min(5).max(300).optional(),
  detailedDescription: z.string().trim().max(2000).optional().nullable(),
  icon: z.string().trim().max(50).optional().nullable(),
  displayOrder: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
})

const updateServiceStatusSchema = z.object({
  isActive: z.boolean(),
})

const createChecklistSchema = z.object({
  documentName: z.string().trim().min(2, 'Document name is required').max(150),
  description: z.string().trim().max(500).optional().nullable(),
  isRequired: z.boolean().optional().default(false),
  displayOrder: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional().default(true),
})

const updateChecklistSchema = z.object({
  documentName: z.string().trim().min(2).max(150).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  isRequired: z.boolean().optional(),
  displayOrder: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
})

const reorderChecklistSchema = z.object({
  orderedIds: z.array(z.string().uuid()).min(1),
})

function parsePagination(query: Request['query']) {
  const page = Math.max(1, Number(query.page) || 1)
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 10))
  const skip = (page - 1) * limit
  return { page, limit, skip }
}

export async function getAdminDashboard(req: Request, res: Response, next: NextFunction) {
  try {
    const [
      totalApplications,
      newApplications,
      pendingCallbacks,
      contactedCustomers,
      documentsPending,
      inProgress,
      completed,
      unreadNotifications,
      pendingFollowUps,
      recentApplications,
      recentActivities,
      statusGroups,
      categoryServices,
      upcomingFollowUps,
    ] = await Promise.all([
      prisma.application.count(),
      prisma.application.count({ where: { currentStatus: ApplicationStatus.NEW } }),
      prisma.application.count({ where: { currentStatus: ApplicationStatus.CONTACT_PENDING } }),
      prisma.application.count({ where: { currentStatus: ApplicationStatus.CONTACTED } }),
      prisma.application.count({ where: { currentStatus: ApplicationStatus.DOCUMENTS_PENDING } }),
      prisma.application.count({ where: { currentStatus: ApplicationStatus.IN_PROGRESS } }),
      prisma.application.count({ where: { currentStatus: ApplicationStatus.COMPLETED } }),
      prisma.notification.count({ where: { userId: req.user!.id, isRead: false } }),
      prisma.followUp.count({ where: { status: FollowUpStatus.SCHEDULED } }),
      prisma.application.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          referenceId: true,
          currentStatus: true,
          createdAt: true,
          customer: {
            select: {
              user: { select: { fullName: true, mobile: true } },
            },
          },
          service: {
            select: { name: true, category: { select: { name: true } } },
          },
          assignments: {
            where: { isActive: true },
            take: 1,
            select: { advisor: { select: { id: true, fullName: true } } },
          },
        },
      }),
      prisma.applicationStatusHistory.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: {
          id: true,
          fromStatus: true,
          toStatus: true,
          remarks: true,
          createdAt: true,
          application: { select: { id: true, referenceId: true } },
          changedBy: { select: { fullName: true } },
        },
      }),
      prisma.application.groupBy({
        by: ['currentStatus'],
        _count: { _all: true },
      }),
      prisma.serviceCategory.findMany({
        where: { isActive: true },
        orderBy: { displayOrder: 'asc' },
        select: {
          id: true,
          name: true,
          services: {
            select: {
              _count: { select: { applications: true } },
            },
          },
        },
      }),
      prisma.followUp.findMany({
        where: { status: FollowUpStatus.SCHEDULED },
        orderBy: { scheduledAt: 'asc' },
        take: 5,
        select: {
          id: true,
          scheduledAt: true,
          nextSteps: true,
          application: {
            select: {
              id: true,
              referenceId: true,
              customer: { select: { user: { select: { fullName: true } } } },
            },
          },
          advisor: { select: { fullName: true } },
        },
      }),
    ])

    const statusDistribution = statusGroups.map((g) => ({
      status: g.currentStatus,
      count: g._count._all,
    }))

    const categoryDistribution = categoryServices.map((cat) => ({
      category: cat.name,
      count: cat.services.reduce((sum, svc) => sum + svc._count.applications, 0),
    }))

    res.status(200).json({
      success: true,
      stats: {
        totalApplications,
        newApplications,
        pendingCallbacks,
        contactedCustomers,
        documentsPending,
        inProgress,
        completed,
        unreadNotifications,
        pendingFollowUps,
      },
      recentApplications,
      recentActivities,
      statusDistribution,
      categoryDistribution,
      upcomingFollowUps,
    })
  } catch (err) {
    next(err)
  }
}

export async function getAdminApplications(req: Request, res: Response, next: NextFunction) {
  try {
    const { page, limit, skip } = parsePagination(req.query)
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : ''
    const serviceId = typeof req.query.serviceId === 'string' ? req.query.serviceId.trim() : ''
    const advisorId = typeof req.query.advisorId === 'string' ? req.query.advisorId.trim() : ''
    const dateFrom = typeof req.query.dateFrom === 'string' ? req.query.dateFrom.trim() : ''
    const dateTo = typeof req.query.dateTo === 'string' ? req.query.dateTo.trim() : ''

    const where: Prisma.ApplicationWhereInput = {}

    if (status && Object.values(ApplicationStatus).includes(status as ApplicationStatus)) {
      where.currentStatus = status as ApplicationStatus
    }
    if (serviceId) {
      where.serviceId = serviceId
    }
    if (advisorId) {
      where.assignments = { some: { advisorId, isActive: true } }
    }
    if (dateFrom || dateTo) {
      where.createdAt = {}
      if (dateFrom) where.createdAt.gte = new Date(dateFrom)
      if (dateTo) {
        const end = new Date(dateTo)
        end.setHours(23, 59, 59, 999)
        where.createdAt.lte = end
      }
    }
    if (search) {
      where.OR = [
        { referenceId: { contains: search, mode: 'insensitive' } },
        { customer: { user: { fullName: { contains: search, mode: 'insensitive' } } } },
        { customer: { user: { mobile: { contains: search, mode: 'insensitive' } } } },
      ]
    }

    const [total, applications, services, advisors] = await Promise.all([
      prisma.application.count({ where }),
      prisma.application.findMany({
        where,
        orderBy: (() => {
          const sortBy = typeof req.query.sortBy === 'string' ? req.query.sortBy : 'createdAt'
          const sortOrder = req.query.sortOrder === 'asc' ? 'asc' : 'desc'
          if (sortBy === 'updatedAt') return { updatedAt: sortOrder }
          if (sortBy === 'referenceId') return { referenceId: sortOrder }
          return { createdAt: sortOrder }
        })(),
        skip,
        take: limit,
        select: {
          id: true,
          referenceId: true,
          currentStatus: true,
          preferredContactTime: true,
          createdAt: true,
          updatedAt: true,
          customer: {
            select: {
              id: true,
              user: { select: { fullName: true, mobile: true, email: true } },
            },
          },
          service: {
            select: { id: true, name: true, category: { select: { name: true } } },
          },
          assignments: {
            where: { isActive: true },
            take: 1,
            select: { advisor: { select: { id: true, fullName: true } } },
          },
        },
      }),
      prisma.service.findMany({
        orderBy: [{ category: { displayOrder: 'asc' } }, { displayOrder: 'asc' }],
        select: { id: true, name: true },
      }),
      prisma.user.findMany({
        where: { role: Role.ADVISOR },
        orderBy: { fullName: 'asc' },
        select: { id: true, fullName: true, isActive: true },
      }),
    ])

    res.status(200).json({
      success: true,
      applications,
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

export async function getAdminCustomers(req: Request, res: Response, next: NextFunction) {
  try {
    const { page, limit, skip } = parsePagination(req.query)
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : ''

    const where: Prisma.UserWhereInput = { role: Role.CUSTOMER }
    if (status === 'active') where.isActive = true
    if (status === 'inactive') where.isActive = false
    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { mobile: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ]
    }

    const [total, customers] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          fullName: true,
          email: true,
          mobile: true,
          isActive: true,
          createdAt: true,
          customerProfile: {
            select: {
              id: true,
              city: true,
              state: true,
              _count: { select: { applications: true } },
              applications: {
                orderBy: { updatedAt: 'desc' },
                take: 1,
                select: { updatedAt: true, currentStatus: true, referenceId: true },
              },
            },
          },
        },
      }),
    ])

    res.status(200).json({
      success: true,
      customers,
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

export async function getAdminCustomerDetail(req: Request, res: Response, next: NextFunction) {
  try {
    const customerId = String(req.params.id)

    const customer = await prisma.user.findFirst({
      where: { id: customerId, role: Role.CUSTOMER },
      select: {
        id: true,
        fullName: true,
        email: true,
        mobile: true,
        isActive: true,
        createdAt: true,
        mobileVerifiedAt: true,
        customerProfile: {
          select: {
            id: true,
            city: true,
            state: true,
            occupation: true,
            preferredContactTime: true,
            profilePhotoUrl: true,
            applications: {
              orderBy: { createdAt: 'desc' },
              select: {
                id: true,
                referenceId: true,
                currentStatus: true,
                createdAt: true,
                updatedAt: true,
                service: {
                  select: { name: true, category: { select: { name: true } } },
                },
                assignments: {
                  where: { isActive: true },
                  take: 1,
                  select: { advisor: { select: { fullName: true } } },
                },
              },
            },
          },
        },
      },
    })

    if (!customer) {
      throw new AppError('Customer not found', 404)
    }

    res.status(200).json({
      success: true,
      customer,
    })
  } catch (err) {
    next(err)
  }
}

export async function getAdminAdvisors(req: Request, res: Response, next: NextFunction) {
  try {
    const { page, limit, skip } = parsePagination(req.query)
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : ''

    const where: Prisma.UserWhereInput = { role: Role.ADVISOR }
    if (status === 'active') where.isActive = true
    if (status === 'inactive') where.isActive = false
    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { mobile: { contains: search, mode: 'insensitive' } },
      ]
    }

    const [total, advisors] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          fullName: true,
          email: true,
          mobile: true,
          isActive: true,
          createdAt: true,
          advisorProfile: {
            select: {
              id: true,
              employeeCode: true,
              designation: true,
              department: true,
              isAvailable: true,
              servicePermissions: {
                select: {
                  service: { select: { id: true, name: true } },
                },
              },
            },
          },
          _count: {
            select: {
              advisorAssignments: { where: { isActive: true } },
            },
          },
        },
      }),
    ])

    res.status(200).json({
      success: true,
      advisors,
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

export async function createAdminAdvisor(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = createAdvisorSchema.parse(req.body)
    const email = parsed.email.toLowerCase()
    const mobile = normalizeMobile(parsed.mobile)

    if (!/^\d{10,15}$/.test(mobile)) {
      throw new AppError('Enter a valid 10 to 15 digit mobile number', 400)
    }

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email }, { mobile }] },
      select: { id: true, email: true, mobile: true },
    })

    if (existing) {
      throw new AppError('An account with this email or mobile number already exists', 409)
    }

    const passwordHash = await bcrypt.hash(parsed.password, 12)
    const now = new Date()

    const advisor = await prisma.user.create({
      data: {
        fullName: parsed.fullName,
        email,
        mobile,
        passwordHash,
        role: Role.ADVISOR,
        isActive: parsed.isActive,
        emailVerifiedAt: now,
        mobileVerifiedAt: now,
        advisorProfile: {
          create: {
            employeeCode: parsed.employeeCode?.trim() || null,
            designation: parsed.designation?.trim() || null,
            department: parsed.department?.trim() || null,
            servicePermissions: {
              create: parsed.serviceIds.map((serviceId) => ({ serviceId })),
            },
          },
        },
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        mobile: true,
        role: true,
        isActive: true,
        createdAt: true,
        advisorProfile: {
          select: {
            id: true,
            employeeCode: true,
            designation: true,
            department: true,
            isAvailable: true,
            servicePermissions: {
              select: { service: { select: { id: true, name: true } } },
            },
          },
        },
      },
    })

    await prisma.auditLog.create({
      data: {
        actorId: req.user!.id,
        action: 'ADVISOR_CREATED',
        entityType: 'User',
        entityId: advisor.id,
        metadata: { email, serviceIds: parsed.serviceIds },
        ipAddress: req.ip ?? null,
        userAgent: req.get('user-agent') ?? null,
      },
    })

    res.status(201).json({
      success: true,
      message: 'Advisor created successfully',
      advisor,
    })
  } catch (err) {
    next(err)
  }
}

export async function getAdminAdvisorDetail(req: Request, res: Response, next: NextFunction) {
  try {
    const advisorId = String(req.params.id)

    const advisor = await prisma.user.findFirst({
      where: { id: advisorId, role: Role.ADVISOR },
      select: {
        id: true,
        fullName: true,
        email: true,
        mobile: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        advisorProfile: {
          select: {
            id: true,
            employeeCode: true,
            designation: true,
            department: true,
            isAvailable: true,
            servicePermissions: {
              select: { service: { select: { id: true, name: true } } },
            },
          },
        },
        advisorAssignments: {
          where: { isActive: true },
          orderBy: { assignedAt: 'desc' },
          select: {
            id: true,
            assignedAt: true,
            application: {
              select: {
                id: true,
                referenceId: true,
                currentStatus: true,
                createdAt: true,
                customer: { select: { user: { select: { fullName: true, mobile: true } } } },
                service: { select: { name: true } },
              },
            },
          },
        },
        followUps: {
          orderBy: { scheduledAt: 'desc' },
          take: 10,
          select: {
            id: true,
            scheduledAt: true,
            status: true,
            callSummary: true,
            application: { select: { referenceId: true } },
          },
        },
      },
    })

    if (!advisor) {
      throw new AppError('Advisor not found', 404)
    }

    res.status(200).json({
      success: true,
      advisor,
    })
  } catch (err) {
    next(err)
  }
}

export async function updateAdminAdvisor(req: Request, res: Response, next: NextFunction) {
  try {
    const advisorId = String(req.params.id)
    const parsed = updateAdvisorSchema.parse(req.body)

    const existing = await prisma.user.findFirst({
      where: { id: advisorId, role: Role.ADVISOR },
      include: { advisorProfile: true },
    })

    if (!existing) {
      throw new AppError('Advisor not found', 404)
    }

    const email = parsed.email ? parsed.email.toLowerCase() : undefined
    const mobile = parsed.mobile ? normalizeMobile(parsed.mobile) : undefined

    if (mobile && !/^\d{10,15}$/.test(mobile)) {
      throw new AppError('Enter a valid 10 to 15 digit mobile number', 400)
    }

    if (email && email !== existing.email) {
      const conflict = await prisma.user.findUnique({ where: { email }, select: { id: true } })
      if (conflict) throw new AppError('Email is already in use', 409)
    }

    if (mobile && mobile !== existing.mobile) {
      const conflict = await prisma.user.findUnique({ where: { mobile }, select: { id: true } })
      if (conflict) throw new AppError('Mobile number is already in use', 409)
    }

    const passwordHash = parsed.password ? await bcrypt.hash(parsed.password, 12) : undefined

    const updated = await prisma.user.update({
      where: { id: advisorId },
      data: {
        ...(parsed.fullName ? { fullName: parsed.fullName } : {}),
        ...(email ? { email } : {}),
        ...(mobile ? { mobile } : {}),
        ...(passwordHash ? { passwordHash } : {}),
        advisorProfile: {
          update: {
            ...(parsed.employeeCode !== undefined
              ? { employeeCode: parsed.employeeCode?.trim() || null }
              : {}),
            ...(parsed.designation !== undefined
              ? { designation: parsed.designation?.trim() || null }
              : {}),
            ...(parsed.department !== undefined
              ? { department: parsed.department?.trim() || null }
              : {}),
            ...(parsed.isAvailable !== undefined ? { isAvailable: parsed.isAvailable } : {}),
          },
        },
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        mobile: true,
        isActive: true,
        advisorProfile: {
          select: {
            id: true,
            employeeCode: true,
            designation: true,
            department: true,
            isAvailable: true,
          },
        },
      },
    })

    await prisma.auditLog.create({
      data: {
        actorId: req.user!.id,
        action: 'ADVISOR_UPDATED',
        entityType: 'User',
        entityId: advisorId,
        ipAddress: req.ip ?? null,
        userAgent: req.get('user-agent') ?? null,
      },
    })

    res.status(200).json({
      success: true,
      message: 'Advisor updated successfully',
      advisor: updated,
    })
  } catch (err) {
    next(err)
  }
}

export async function updateAdminAdvisorStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const advisorId = String(req.params.id)
    const { isActive } = updateAdvisorStatusSchema.parse(req.body)

    const existing = await prisma.user.findFirst({
      where: { id: advisorId, role: Role.ADVISOR },
      select: { id: true },
    })

    if (!existing) {
      throw new AppError('Advisor not found', 404)
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: advisorId },
        data: { isActive },
      })

      if (!isActive) {
        await tx.refreshToken.updateMany({
          where: { userId: advisorId, revokedAt: null },
          data: { revokedAt: new Date() },
        })
      }

      await tx.auditLog.create({
        data: {
          actorId: req.user!.id,
          action: isActive ? 'ADVISOR_ACTIVATED' : 'ADVISOR_DEACTIVATED',
          entityType: 'User',
          entityId: advisorId,
          ipAddress: req.ip ?? null,
          userAgent: req.get('user-agent') ?? null,
        },
      })
    })

    res.status(200).json({
      success: true,
      message: isActive ? 'Advisor activated' : 'Advisor deactivated',
      isActive,
    })
  } catch (err) {
    next(err)
  }
}

export async function updateAdminAdvisorServices(req: Request, res: Response, next: NextFunction) {
  try {
    const advisorId = String(req.params.id)
    const { serviceIds } = updateAdvisorServicesSchema.parse(req.body)

    const advisor = await prisma.user.findFirst({
      where: { id: advisorId, role: Role.ADVISOR },
      include: { advisorProfile: true },
    })

    if (!advisor || !advisor.advisorProfile) {
      throw new AppError('Advisor not found', 404)
    }

    const advisorProfileId = advisor.advisorProfile.id

    await prisma.$transaction(async (tx) => {
      await tx.advisorServicePermission.deleteMany({
        where: { advisorId: advisorProfileId },
      })

      if (serviceIds.length > 0) {
        await tx.advisorServicePermission.createMany({
          data: serviceIds.map((serviceId) => ({
            advisorId: advisorProfileId,
            serviceId,
          })),
          skipDuplicates: true,
        })
      }

      await tx.auditLog.create({
        data: {
          actorId: req.user!.id,
          action: 'ADVISOR_SERVICES_UPDATED',
          entityType: 'AdvisorProfile',
          entityId: advisorProfileId,
          metadata: { serviceIds },
          ipAddress: req.ip ?? null,
          userAgent: req.get('user-agent') ?? null,
        },
      })
    })

    res.status(200).json({
      success: true,
      message: 'Advisor service permissions updated',
    })
  } catch (err) {
    next(err)
  }
}

export async function getAdminServices(_req: Request, res: Response, next: NextFunction) {
  try {
    const services = await prisma.service.findMany({
      orderBy: [{ category: { displayOrder: 'asc' } }, { displayOrder: 'asc' }],
      select: {
        id: true,
        categoryId: true,
        name: true,
        slug: true,
        shortDescription: true,
        detailedDescription: true,
        icon: true,
        displayOrder: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        category: { select: { id: true, name: true, slug: true } },
        _count: {
          select: { checklists: true, applications: true },
        },
      },
    })

    res.status(200).json({
      success: true,
      services,
    })
  } catch (err) {
    next(err)
  }
}

export async function getAdminCategories(_req: Request, res: Response, next: NextFunction) {
  try {
    const categories = await prisma.serviceCategory.findMany({
      orderBy: { displayOrder: 'asc' },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        displayOrder: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { services: true } },
      },
    })

    res.status(200).json({ success: true, categories })
  } catch (err) {
    next(err)
  }
}

export async function createAdminCategory(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = createCategorySchema.parse(req.body)
    const slug = slugify(parsed.slug || parsed.name)
    if (!slug) throw new AppError('Valid category slug is required', 400)

    const conflict = await prisma.serviceCategory.findFirst({
      where: { OR: [{ name: parsed.name }, { slug }] },
      select: { id: true },
    })
    if (conflict) {
      throw new AppError('A category with this name or slug already exists', 409)
    }

    const maxOrder = await prisma.serviceCategory.aggregate({ _max: { displayOrder: true } })
    const displayOrder = parsed.displayOrder ?? (maxOrder._max.displayOrder ?? 0) + 1

    const category = await prisma.serviceCategory.create({
      data: {
        name: parsed.name,
        slug,
        description: parsed.description?.trim() || null,
        displayOrder,
        isActive: parsed.isActive,
      },
    })

    await prisma.auditLog.create({
      data: {
        actorId: req.user!.id,
        action: 'CATEGORY_CREATED',
        entityType: 'ServiceCategory',
        entityId: category.id,
        metadata: { name: category.name, slug: category.slug },
        ipAddress: req.ip ?? null,
        userAgent: req.get('user-agent') ?? null,
      },
    })

    res.status(201).json({ success: true, message: 'Category created', category })
  } catch (err) {
    next(err)
  }
}

export async function updateAdminCategory(req: Request, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id)
    const parsed = updateCategorySchema.parse(req.body)

    const existing = await prisma.serviceCategory.findUnique({ where: { id } })
    if (!existing) throw new AppError('Category not found', 404)

    const nextSlug = parsed.slug ? slugify(parsed.slug) : undefined
    if (parsed.name || nextSlug) {
      const conflict = await prisma.serviceCategory.findFirst({
        where: {
          id: { not: id },
          OR: [
            ...(parsed.name ? [{ name: parsed.name }] : []),
            ...(nextSlug ? [{ slug: nextSlug }] : []),
          ],
        },
        select: { id: true },
      })
      if (conflict) {
        throw new AppError('Another category already uses that name or slug', 409)
      }
    }

    const category = await prisma.serviceCategory.update({
      where: { id },
      data: {
        ...(parsed.name ? { name: parsed.name } : {}),
        ...(nextSlug ? { slug: nextSlug } : {}),
        ...(parsed.description !== undefined
          ? { description: parsed.description?.trim() || null }
          : {}),
        ...(parsed.displayOrder !== undefined ? { displayOrder: parsed.displayOrder } : {}),
        ...(parsed.isActive !== undefined ? { isActive: parsed.isActive } : {}),
      },
    })

    await prisma.auditLog.create({
      data: {
        actorId: req.user!.id,
        action: 'CATEGORY_UPDATED',
        entityType: 'ServiceCategory',
        entityId: id,
        ipAddress: req.ip ?? null,
        userAgent: req.get('user-agent') ?? null,
      },
    })

    res.status(200).json({ success: true, message: 'Category updated', category })
  } catch (err) {
    next(err)
  }
}

export async function createAdminService(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = createServiceSchema.parse(req.body)
    const slug = slugify(parsed.slug || parsed.name)
    if (!slug) throw new AppError('Valid service slug is required', 400)

    const category = await prisma.serviceCategory.findUnique({
      where: { id: parsed.categoryId },
      select: { id: true },
    })
    if (!category) throw new AppError('Selected category does not exist', 404)

    const conflict = await prisma.service.findUnique({ where: { slug }, select: { id: true } })
    if (conflict) throw new AppError('A service with this slug already exists', 409)

    const maxOrder = await prisma.service.aggregate({
      where: { categoryId: parsed.categoryId },
      _max: { displayOrder: true },
    })
    const displayOrder = parsed.displayOrder ?? (maxOrder._max.displayOrder ?? 0) + 1

    const service = await prisma.service.create({
      data: {
        categoryId: parsed.categoryId,
        name: parsed.name,
        slug,
        shortDescription: parsed.shortDescription,
        detailedDescription: parsed.detailedDescription?.trim() || null,
        icon: parsed.icon?.trim() || 'wallet',
        displayOrder,
        isActive: parsed.isActive,
      },
      include: { category: { select: { id: true, name: true, slug: true } } },
    })

    await prisma.auditLog.create({
      data: {
        actorId: req.user!.id,
        action: 'SERVICE_CREATED',
        entityType: 'Service',
        entityId: service.id,
        metadata: { name: service.name, slug: service.slug },
        ipAddress: req.ip ?? null,
        userAgent: req.get('user-agent') ?? null,
      },
    })

    res.status(201).json({ success: true, message: 'Service created', service })
  } catch (err) {
    next(err)
  }
}

export async function updateAdminService(req: Request, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id)
    const parsed = updateServiceSchema.parse(req.body)

    const existing = await prisma.service.findUnique({ where: { id } })
    if (!existing) throw new AppError('Service not found', 404)

    if (parsed.categoryId) {
      const cat = await prisma.serviceCategory.findUnique({
        where: { id: parsed.categoryId },
        select: { id: true },
      })
      if (!cat) throw new AppError('Selected category does not exist', 404)
    }

    const nextSlug = parsed.slug ? slugify(parsed.slug) : undefined
    if (nextSlug && nextSlug !== existing.slug) {
      const conflict = await prisma.service.findUnique({
        where: { slug: nextSlug },
        select: { id: true },
      })
      if (conflict) throw new AppError('Another service already uses that slug', 409)
    }

    const service = await prisma.service.update({
      where: { id },
      data: {
        ...(parsed.categoryId ? { categoryId: parsed.categoryId } : {}),
        ...(parsed.name ? { name: parsed.name } : {}),
        ...(nextSlug ? { slug: nextSlug } : {}),
        ...(parsed.shortDescription ? { shortDescription: parsed.shortDescription } : {}),
        ...(parsed.detailedDescription !== undefined
          ? { detailedDescription: parsed.detailedDescription?.trim() || null }
          : {}),
        ...(parsed.icon !== undefined ? { icon: parsed.icon?.trim() || null } : {}),
        ...(parsed.displayOrder !== undefined ? { displayOrder: parsed.displayOrder } : {}),
        ...(parsed.isActive !== undefined ? { isActive: parsed.isActive } : {}),
      },
      include: { category: { select: { id: true, name: true, slug: true } } },
    })

    await prisma.auditLog.create({
      data: {
        actorId: req.user!.id,
        action: 'SERVICE_UPDATED',
        entityType: 'Service',
        entityId: id,
        ipAddress: req.ip ?? null,
        userAgent: req.get('user-agent') ?? null,
      },
    })

    res.status(200).json({ success: true, message: 'Service updated', service })
  } catch (err) {
    next(err)
  }
}

export async function updateAdminServiceStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id)
    const { isActive } = updateServiceStatusSchema.parse(req.body)

    const existing = await prisma.service.findUnique({ where: { id }, select: { id: true } })
    if (!existing) throw new AppError('Service not found', 404)

    const service = await prisma.service.update({
      where: { id },
      data: { isActive },
      select: { id: true, isActive: true },
    })

    await prisma.auditLog.create({
      data: {
        actorId: req.user!.id,
        action: isActive ? 'SERVICE_ACTIVATED' : 'SERVICE_DEACTIVATED',
        entityType: 'Service',
        entityId: id,
        ipAddress: req.ip ?? null,
        userAgent: req.get('user-agent') ?? null,
      },
    })

    res.status(200).json({
      success: true,
      message: isActive ? 'Service activated' : 'Service deactivated',
      service,
    })
  } catch (err) {
    next(err)
  }
}

export async function getAdminServiceChecklists(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const serviceId = String(req.params.serviceId)
    const service = await prisma.service.findUnique({
      where: { id: serviceId },
      select: { id: true, name: true, slug: true },
    })
    if (!service) throw new AppError('Service not found', 404)

    const items = await prisma.documentChecklist.findMany({
      where: { serviceId },
      orderBy: { displayOrder: 'asc' },
      select: {
        id: true,
        serviceId: true,
        documentName: true,
        description: true,
        isRequired: true,
        displayOrder: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    res.status(200).json({ success: true, service, items })
  } catch (err) {
    next(err)
  }
}

export async function createAdminChecklistItem(req: Request, res: Response, next: NextFunction) {
  try {
    const serviceId = String(req.params.serviceId)
    const parsed = createChecklistSchema.parse(req.body)

    const service = await prisma.service.findUnique({
      where: { id: serviceId },
      select: { id: true },
    })
    if (!service) throw new AppError('Service not found', 404)

    const maxOrder = await prisma.documentChecklist.aggregate({
      where: { serviceId },
      _max: { displayOrder: true },
    })
    const displayOrder = parsed.displayOrder ?? (maxOrder._max.displayOrder ?? 0) + 1

    const item = await prisma.documentChecklist.create({
      data: {
        serviceId,
        documentName: parsed.documentName,
        description: parsed.description?.trim() || null,
        isRequired: parsed.isRequired,
        displayOrder,
        isActive: parsed.isActive,
      },
    })

    await prisma.auditLog.create({
      data: {
        actorId: req.user!.id,
        action: 'CHECKLIST_ITEM_CREATED',
        entityType: 'DocumentChecklist',
        entityId: item.id,
        metadata: { serviceId, documentName: item.documentName },
        ipAddress: req.ip ?? null,
        userAgent: req.get('user-agent') ?? null,
      },
    })

    res.status(201).json({ success: true, message: 'Checklist item added', item })
  } catch (err) {
    next(err)
  }
}

export async function updateAdminChecklistItem(req: Request, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id)
    const parsed = updateChecklistSchema.parse(req.body)

    const existing = await prisma.documentChecklist.findUnique({ where: { id } })
    if (!existing) throw new AppError('Checklist item not found', 404)

    const item = await prisma.documentChecklist.update({
      where: { id },
      data: {
        ...(parsed.documentName ? { documentName: parsed.documentName } : {}),
        ...(parsed.description !== undefined
          ? { description: parsed.description?.trim() || null }
          : {}),
        ...(parsed.isRequired !== undefined ? { isRequired: parsed.isRequired } : {}),
        ...(parsed.displayOrder !== undefined ? { displayOrder: parsed.displayOrder } : {}),
        ...(parsed.isActive !== undefined ? { isActive: parsed.isActive } : {}),
      },
    })

    await prisma.auditLog.create({
      data: {
        actorId: req.user!.id,
        action: 'CHECKLIST_ITEM_UPDATED',
        entityType: 'DocumentChecklist',
        entityId: id,
        ipAddress: req.ip ?? null,
        userAgent: req.get('user-agent') ?? null,
      },
    })

    res.status(200).json({ success: true, message: 'Checklist item updated', item })
  } catch (err) {
    next(err)
  }
}

export async function reorderAdminChecklistItems(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const serviceId = String(req.params.serviceId)
    const { orderedIds } = reorderChecklistSchema.parse(req.body)

    const service = await prisma.service.findUnique({
      where: { id: serviceId },
      select: { id: true },
    })
    if (!service) throw new AppError('Service not found', 404)

    await prisma.$transaction(
      orderedIds.map((itemId, index) =>
        prisma.documentChecklist.updateMany({
          where: { id: itemId, serviceId },
          data: { displayOrder: index + 1 },
        }),
      ),
    )

    await prisma.auditLog.create({
      data: {
        actorId: req.user!.id,
        action: 'CHECKLIST_REORDERED',
        entityType: 'Service',
        entityId: serviceId,
        metadata: { orderedIds },
        ipAddress: req.ip ?? null,
        userAgent: req.get('user-agent') ?? null,
      },
    })

    res.status(200).json({ success: true, message: 'Checklist order updated' })
  } catch (err) {
    next(err)
  }
}

export async function deleteAdminChecklistItem(req: Request, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id)
    const existing = await prisma.documentChecklist.findUnique({
      where: { id },
      select: { id: true, serviceId: true, documentName: true },
    })
    if (!existing) throw new AppError('Checklist item not found', 404)

    await prisma.documentChecklist.delete({ where: { id } })

    await prisma.auditLog.create({
      data: {
        actorId: req.user!.id,
        action: 'CHECKLIST_ITEM_DELETED',
        entityType: 'DocumentChecklist',
        entityId: id,
        metadata: { serviceId: existing.serviceId, documentName: existing.documentName },
        ipAddress: req.ip ?? null,
        userAgent: req.get('user-agent') ?? null,
      },
    })

    res.status(200).json({ success: true, message: 'Checklist item deleted' })
  } catch (err) {
    next(err)
  }
}

export async function getAdminReports(_req: Request, res: Response, next: NextFunction) {
  try {
    const [totalCustomers, activeAdvisors, totalApplications, externalCollectedCount, auditLogs] =
      await Promise.all([
        prisma.user.count({ where: { role: Role.CUSTOMER } }),
        prisma.user.count({ where: { role: Role.ADVISOR, isActive: true } }),
        prisma.application.count(),
        prisma.application.count({ where: { documentsCollectedExternally: true } }),
        prisma.auditLog.findMany({
          orderBy: { createdAt: 'desc' },
          take: 50,
          select: {
            id: true,
            action: true,
            entityType: true,
            entityId: true,
            ipAddress: true,
            createdAt: true,
            actor: { select: { fullName: true, role: true } },
          },
        }),
      ])

    res.status(200).json({
      success: true,
      summary: {
        totalCustomers,
        activeAdvisors,
        totalApplications,
        externalCollectedCount,
      },
      auditLogs,
    })
  } catch (err) {
    next(err)
  }
}

export async function getAdminApplicationDetail(req: Request, res: Response, next: NextFunction) {
  try {
    const application = await getStaffApplicationDetail(String(req.params.id))
    res.status(200).json({ success: true, application })
  } catch (err) {
    next(err)
  }
}

export async function assignAdminApplication(req: Request, res: Response, next: NextFunction) {
  try {
    const applicationId = String(req.params.id)
    const { advisorId } = assignApplicationSchema.parse(req.body)

    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      select: {
        id: true,
        referenceId: true,
        serviceId: true,
        service: { select: { name: true } },
        assignments: {
          where: { isActive: true },
          select: { id: true, advisorId: true },
        },
      },
    })

    if (!application) {
      throw new AppError('Application not found', 404)
    }

    if (advisorId) {
      const advisor = await prisma.user.findFirst({
        where: { id: advisorId, role: Role.ADVISOR, isActive: true },
        include: {
          advisorProfile: {
            include: {
              servicePermissions: {
                where: { serviceId: application.serviceId },
                select: { id: true },
              },
            },
          },
        },
      })

      if (!advisor || !advisor.advisorProfile) {
        throw new AppError('Selected advisor is invalid or inactive', 400)
      }

      if (advisor.advisorProfile.servicePermissions.length === 0) {
        throw new AppError(
          `Advisor does not have service permission for ${application.service.name}`,
          400,
        )
      }
    }

    const previousAdvisorIds = application.assignments.map((a) => a.advisorId)
    const now = new Date()

    await prisma.$transaction(async (tx) => {
      if (application.assignments.length > 0) {
        await tx.applicationAssignment.updateMany({
          where: { applicationId, isActive: true },
          data: { isActive: false, unassignedAt: now },
        })
      }

      if (advisorId) {
        await tx.applicationAssignment.create({
          data: {
            applicationId,
            advisorId,
            assignedById: req.user!.id,
            isActive: true,
          },
        })

        const isReassign = previousAdvisorIds.length > 0 && !previousAdvisorIds.includes(advisorId)
        await tx.notification.create({
          data: {
            userId: advisorId,
            type: NotificationType.APPLICATION_ASSIGNED,
            title: isReassign
              ? `Reassigned Enquiry: ${application.referenceId}`
              : `New Assignment: ${application.referenceId}`,
            message: `Enquiry ${application.referenceId} (${application.service.name}) has been assigned to you.`,
            metadata: { applicationId, referenceId: application.referenceId },
          },
        })
      }

      for (const prevId of previousAdvisorIds) {
        if (prevId !== advisorId) {
          await tx.notification.create({
            data: {
              userId: prevId,
              type: NotificationType.APPLICATION_ASSIGNED,
              title: `Enquiry Reassigned: ${application.referenceId}`,
              message: `Enquiry ${application.referenceId} is no longer assigned to you.`,
              metadata: { applicationId, referenceId: application.referenceId },
            },
          })
        }
      }

      await tx.auditLog.create({
        data: {
          actorId: req.user!.id,
          action: advisorId ? 'APPLICATION_ASSIGNED' : 'APPLICATION_UNASSIGNED',
          entityType: 'Application',
          entityId: applicationId,
          metadata: { advisorId, previousAdvisorIds },
          ipAddress: req.ip ?? null,
          userAgent: req.get('user-agent') ?? null,
        },
      })
    })

    const updatedApplication = await getStaffApplicationDetail(applicationId)
    res.status(200).json({
      success: true,
      message: advisorId ? 'Advisor assigned successfully' : 'Assignment removed',
      application: updatedApplication,
    })
  } catch (err) {
    next(err)
  }
}

export async function updateAdminApplicationStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = updateStatusSchema.parse(req.body)
    const application = await transitionApplicationStatus({
      applicationId: String(req.params.id),
      toStatus: parsed.status,
      actorId: req.user!.id,
      remarks: parsed.remarks,
      customerMessage: parsed.customerMessage,
      ipAddress: req.ip ?? null,
      userAgent: req.get('user-agent') ?? null,
    })

    res.status(200).json({
      success: true,
      message: 'Application status updated',
      application,
    })
  } catch (err) {
    next(err)
  }
}

export async function addAdminApplicationNote(req: Request, res: Response, next: NextFunction) {
  try {
    const { content } = addNoteSchema.parse(req.body)
    const note = await createApplicationNote({
      applicationId: String(req.params.id),
      authorId: req.user!.id,
      content,
      ipAddress: req.ip ?? null,
      userAgent: req.get('user-agent') ?? null,
    })

    res.status(201).json({
      success: true,
      message: 'Internal note added',
      note,
    })
  } catch (err) {
    next(err)
  }
}

export async function createAdminFollowUp(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = createFollowUpSchema.parse(req.body)
    const applicationId = String(req.params.id)

    let advisorId = parsed.advisorId
    if (!advisorId) {
      const activeAssign = await prisma.applicationAssignment.findFirst({
        where: { applicationId, isActive: true },
        select: { advisorId: true },
      })
      advisorId = activeAssign?.advisorId ?? req.user!.id
    }

    const followUp = await createApplicationFollowUp({
      applicationId,
      advisorId,
      actorId: req.user!.id,
      scheduledAt: new Date(parsed.scheduledAt),
      callDateTime: parsed.callDateTime ? new Date(parsed.callDateTime) : null,
      callOutcome: parsed.callOutcome ?? null,
      callSummary: parsed.callSummary ?? null,
      nextSteps: parsed.nextSteps ?? null,
      status: parsed.status,
      ipAddress: req.ip ?? null,
      userAgent: req.get('user-agent') ?? null,
    })

    res.status(201).json({
      success: true,
      message: 'Follow-up recorded',
      followUp,
    })
  } catch (err) {
    next(err)
  }
}

export async function getAdminFollowUps(req: Request, res: Response, next: NextFunction) {
  try {
    const filter = typeof req.query.filter === 'string' ? req.query.filter : 'all'
    const advisorId = typeof req.query.advisorId === 'string' ? req.query.advisorId : undefined
    const followUps = await listFollowUpsByFilter({ filter, advisorId })

    res.status(200).json({
      success: true,
      followUps,
    })
  } catch (err) {
    next(err)
  }
}

export async function updateAdminFollowUp(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = updateFollowUpSchema.parse(req.body)
    const followUp = await updateFollowUpRecord({
      followUpId: String(req.params.id),
      actorId: req.user!.id,
      status: parsed.status,
      scheduledAt: parsed.scheduledAt ? new Date(parsed.scheduledAt) : undefined,
      callDateTime:
        parsed.callDateTime !== undefined
          ? parsed.callDateTime
            ? new Date(parsed.callDateTime)
            : null
          : undefined,
      callOutcome: parsed.callOutcome,
      callSummary: parsed.callSummary,
      nextSteps: parsed.nextSteps,
      ipAddress: req.ip ?? null,
      userAgent: req.get('user-agent') ?? null,
    })

    res.status(200).json({
      success: true,
      message: 'Follow-up updated',
      followUp,
    })
  } catch (err) {
    next(err)
  }
}

export async function updateAdminExternalCollection(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const parsed = externalCollectionSchema.parse(req.body)
    const application = await updateExternalDocumentCollection({
      applicationId: String(req.params.id),
      actorId: req.user!.id,
      documentsCollectedExternally: parsed.documentsCollectedExternally,
      externalCollectionDate: parsed.externalCollectionDate
        ? new Date(parsed.externalCollectionDate)
        : null,
      externalCollectionNotes: parsed.externalCollectionNotes ?? null,
      ipAddress: req.ip ?? null,
      userAgent: req.get('user-agent') ?? null,
    })

    res.status(200).json({
      success: true,
      message: 'External document collection status updated',
      application,
    })
  } catch (err) {
    next(err)
  }
}

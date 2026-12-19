import { NextFunction, Request, Response } from 'express'
import { ApplicationStatus, CallOutcome, FollowUpStatus, Prisma } from '@prisma/client'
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

const updateStatusSchema = z.object({
  status: z.nativeEnum(ApplicationStatus),
  remarks: z.string().trim().max(500).optional(),
  customerMessage: z.string().trim().max(500).optional(),
})

const addNoteSchema = z.object({
  content: z.string().trim().min(1, 'Note content is required').max(2000),
})

const createFollowUpSchema = z.object({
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

export async function getAdvisorDashboard(req: Request, res: Response, next: NextFunction) {
  try {
    const advisorId = req.user!.id
    const advisorProfileId = req.user?.advisorProfile?.id

    const assignedWhere: Prisma.ApplicationWhereInput = {
      assignments: { some: { advisorId, isActive: true } },
    }

    const now = new Date()
    const startOfToday = new Date(now)
    startOfToday.setHours(0, 0, 0, 0)
    const endOfToday = new Date(now)
    endOfToday.setHours(23, 59, 59, 999)
    const pendingFollowUpStatuses: FollowUpStatus[] = [
      FollowUpStatus.PENDING,
      FollowUpStatus.SCHEDULED,
    ]

    const [
      assignedApplications,
      newAssignedApplications,
      pendingCallbacks,
      inProgress,
      completed,
      followUpsDue,
      todaysFollowUps,
      overdueFollowUps,
      unreadNotifications,
      recentApplications,
      upcomingFollowUps,
      permittedServices,
    ] = await Promise.all([
      prisma.application.count({ where: assignedWhere }),
      prisma.application.count({
        where: { ...assignedWhere, currentStatus: ApplicationStatus.NEW },
      }),
      prisma.application.count({
        where: { ...assignedWhere, currentStatus: ApplicationStatus.CONTACT_PENDING },
      }),
      prisma.application.count({
        where: { ...assignedWhere, currentStatus: ApplicationStatus.IN_PROGRESS },
      }),
      prisma.application.count({
        where: { ...assignedWhere, currentStatus: ApplicationStatus.COMPLETED },
      }),
      prisma.followUp.count({
        where: { advisorId, status: { in: pendingFollowUpStatuses } },
      }),
      prisma.followUp.count({
        where: {
          advisorId,
          status: { in: pendingFollowUpStatuses },
          scheduledAt: { gte: startOfToday, lte: endOfToday },
        },
      }),
      prisma.followUp.count({
        where: {
          advisorId,
          status: { in: pendingFollowUpStatuses },
          scheduledAt: { lt: now },
        },
      }),
      prisma.notification.count({
        where: { userId: advisorId, isRead: false },
      }),
      prisma.application.findMany({
        where: assignedWhere,
        orderBy: { updatedAt: 'desc' },
        take: 5,
        select: {
          id: true,
          referenceId: true,
          currentStatus: true,
          preferredContactTime: true,
          createdAt: true,
          updatedAt: true,
          customer: {
            select: { user: { select: { fullName: true, mobile: true } } },
          },
          service: {
            select: { id: true, name: true, category: { select: { name: true } } },
          },
        },
      }),
      prisma.followUp.findMany({
        where: { advisorId, status: FollowUpStatus.SCHEDULED },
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
              customer: { select: { user: { select: { fullName: true, mobile: true } } } },
            },
          },
        },
      }),
      advisorProfileId
        ? prisma.advisorServicePermission.findMany({
            where: { advisorId: advisorProfileId },
            select: { service: { select: { id: true, name: true } } },
          })
        : Promise.resolve([]),
    ])

    res.status(200).json({
      success: true,
      stats: {
        assignedApplications,
        newAssignedApplications,
        pendingCallbacks,
        followUpsDue,
        todaysFollowUps,
        overdueFollowUps,
        inProgress,
        completed,
        unreadNotifications,
      },
      recentApplications,
      upcomingFollowUps,
      permittedServices: permittedServices.map((p) => p.service),
    })
  } catch (err) {
    next(err)
  }
}

export async function getAdvisorApplications(req: Request, res: Response, next: NextFunction) {
  try {
    const advisorId = req.user!.id
    const page = Math.max(1, Number(req.query.page) || 1)
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10))
    const skip = (page - 1) * limit
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : ''

    const where: Prisma.ApplicationWhereInput = {
      assignments: { some: { advisorId, isActive: true } },
    }

    if (status && Object.values(ApplicationStatus).includes(status as ApplicationStatus)) {
      where.currentStatus = status as ApplicationStatus
    }
    if (search) {
      where.OR = [
        { referenceId: { contains: search, mode: 'insensitive' } },
        { customer: { user: { fullName: { contains: search, mode: 'insensitive' } } } },
        { customer: { user: { mobile: { contains: search, mode: 'insensitive' } } } },
      ]
    }

    const [total, applications] = await Promise.all([
      prisma.application.count({ where }),
      prisma.application.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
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
            select: { user: { select: { fullName: true, mobile: true, email: true } } },
          },
          service: {
            select: { id: true, name: true, category: { select: { name: true } } },
          },
        },
      }),
    ])

    res.status(200).json({
      success: true,
      applications,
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

export async function getAdvisorFollowUps(req: Request, res: Response, next: NextFunction) {
  try {
    const filter = typeof req.query.filter === 'string' ? req.query.filter : 'all'
    const followUps = await listFollowUpsByFilter({ filter, advisorId: req.user!.id })

    res.status(200).json({
      success: true,
      followUps,
    })
  } catch (err) {
    next(err)
  }
}

export async function getAdvisorApplicationDetail(req: Request, res: Response, next: NextFunction) {
  try {
    const application = await getStaffApplicationDetail(String(req.params.id))
    res.status(200).json({ success: true, application })
  } catch (err) {
    next(err)
  }
}

export async function updateAdvisorApplicationStatus(
  req: Request,
  res: Response,
  next: NextFunction,
) {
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

export async function addAdvisorApplicationNote(req: Request, res: Response, next: NextFunction) {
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

export async function createAdvisorFollowUp(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = createFollowUpSchema.parse(req.body)
    const followUp = await createApplicationFollowUp({
      applicationId: String(req.params.id),
      advisorId: req.user!.id,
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

export async function updateAdvisorFollowUp(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = updateFollowUpSchema.parse(req.body)
    const followUp = await updateFollowUpRecord({
      followUpId: String(req.params.id),
      actorId: req.user!.id,
      enforceAdvisorId: req.user!.id,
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

export async function updateAdvisorExternalCollection(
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

export async function getAdvisorNotifications(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          type: true,
          title: true,
          message: true,
          isRead: true,
          readAt: true,
          createdAt: true,
        },
      }),
      prisma.notification.count({ where: { userId, isRead: false } }),
    ])

    res.status(200).json({
      success: true,
      unreadCount,
      notifications,
    })
  } catch (err) {
    next(err)
  }
}

export async function getAdvisorProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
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
              select: {
                service: { select: { id: true, name: true, category: { select: { name: true } } } },
              },
            },
          },
        },
      },
    })

    if (!user) {
      throw new AppError('Advisor profile not found', 404)
    }

    res.status(200).json({
      success: true,
      profile: user,
    })
  } catch (err) {
    next(err)
  }
}

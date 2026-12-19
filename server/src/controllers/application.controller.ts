import { NextFunction, Request, Response } from 'express'
import { ApplicationStatus, NotificationType, Prisma, Role } from '@prisma/client'
import { z } from 'zod'
import { prisma } from '../config/db'
import { generateUniqueReferenceId } from '../services/application.service'
import { AppError } from '../utils/AppError'
import { COOKIE_NAMES } from '../utils/cookies'
import { normalizeMobile, verifyAccessToken } from '../utils/crypto'

const publicEnquirySchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(100),
  mobile: z.string().min(10, 'Valid mobile number is required').max(20),
  email: z.string().trim().email('Valid email address is required').max(254).optional().or(z.literal('')),
  service: z.string().trim().min(1, 'Please select a service').max(150),
  city: z.string().trim().max(100).optional().or(z.literal('')),
  preferredContactTime: z.string().trim().max(100).optional().or(z.literal('')),
  message: z.string().trim().max(1000).optional().or(z.literal('')),
  extraDetails: z.record(z.string().trim().max(200)).optional(),
  idempotencyKey: z.string().trim().min(8).max(100).optional(),
  consent: z.literal(true, {
    errorMap: () => ({ message: 'Consent is required to submit an enquiry' }),
  }),
})

const customerEnquirySchema = z.object({
  service: z.string().trim().min(1, 'Please select a service').max(150),
  city: z.string().trim().max(100).optional().or(z.literal('')),
  preferredContactTime: z.string().trim().max(100).optional().or(z.literal('')),
  message: z.string().trim().max(1000).optional().or(z.literal('')),
  extraDetails: z.record(z.string().trim().max(200)).optional(),
  idempotencyKey: z.string().trim().min(8).max(100).optional(),
  consent: z.literal(true, {
    errorMap: () => ({ message: 'Consent is required to submit an enquiry' }),
  }),
})

export async function createCustomerApplication(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user || req.user.role !== Role.CUSTOMER) {
      throw new AppError('Customer authentication required', 401)
    }

    const parsed = customerEnquirySchema.parse(req.body)
    req.body = {
      ...parsed,
      fullName: req.user.fullName,
      mobile: req.user.mobile,
      email: req.user.email ?? '',
    }

    // Delegate to shared enquiry creation with session-verified identity
    await createPublicApplicationWithCustomerId(req, res, req.user.id)
  } catch (err) {
    next(err)
  }
}

export async function createPublicApplication(req: Request, res: Response, next: NextFunction) {
  try {
    // If the caller has an authenticated CUSTOMER session, derive identity from the session
    // rather than trusting the mobile number supplied by the browser.
    let authenticatedCustomerId: string | null = null
    const rawAccessToken = req.cookies?.[COOKIE_NAMES.accessToken] as string | undefined
    if (rawAccessToken) {
      try {
        const tokenPayload = verifyAccessToken(rawAccessToken)
        if (tokenPayload.role === Role.CUSTOMER) {
          authenticatedCustomerId = tokenPayload.sub
        }
      } catch {
        // Ignore expired/invalid cookie on public endpoint
      }
    }

    await createPublicApplicationWithCustomerId(req, res, authenticatedCustomerId)
  } catch (err) {
    next(err)
  }
}

async function createPublicApplicationWithCustomerId(
  req: Request,
  res: Response,
  authenticatedCustomerId: string | null,
) {
  const parsed = publicEnquirySchema.parse(req.body)

    let mobile = normalizeMobile(parsed.mobile)
    if (!authenticatedCustomerId && !/^\d{10,15}$/.test(mobile)) {
      throw new AppError('Enter a valid 10 to 15 digit mobile number', 400)
    }

    const serviceSlugCandidate = parsed.service.toLowerCase().replaceAll(' ', '-')
    const service = await prisma.service.findFirst({
      where: {
        isActive: true,
        OR: [
          { id: parsed.service.length === 36 ? parsed.service : undefined },
          { slug: parsed.service },
          { slug: serviceSlugCandidate },
          { name: { equals: parsed.service, mode: 'insensitive' } },
        ],
      },
      include: {
        checklists: {
          where: { isActive: true },
          orderBy: { displayOrder: 'asc' },
          select: {
            documentName: true,
            description: true,
            isRequired: true,
            displayOrder: true,
          },
        },
      },
    })

    if (!service) {
      throw new AppError('Selected financial service was not found or is inactive', 404)
    }

    const normalizedEmail = parsed.email?.trim() ? parsed.email.trim().toLowerCase() : null

    const checklistSnapshot = {
      version: 1,
      capturedAt: new Date().toISOString(),
      serviceName: service.name,
      items: service.checklists,
    }

    let result: {
      id: string
      referenceId: string
      currentStatus: ApplicationStatus
      createdAt: Date
    } | null = null

    for (let attempt = 0; attempt < 4; attempt++) {
      const existingUser = authenticatedCustomerId
        ? await prisma.user.findUnique({
            where: { id: authenticatedCustomerId },
            include: { customerProfile: true },
          })
        : await prisma.user.findUnique({
            where: { mobile },
            include: { customerProfile: true },
          })

      if (existingUser) {
        mobile = existingUser.mobile
      }

      if (existingUser && existingUser.role !== Role.CUSTOMER) {
        throw new AppError('This mobile number belongs to a staff account', 400)
      }

      if (existingUser && !existingUser.isActive) {
        throw new AppError('This customer account is currently inactive. Please contact support.', 403)
      }

      // Idempotency guard: prevent duplicate applications on retry/refresh
      if (parsed.idempotencyKey && existingUser?.customerProfile) {
        const duplicate = await prisma.application.findFirst({
          where: {
            customerId: existingUser.customerProfile.id,
            serviceId: service.id,
            submittedFormData: {
              path: ['idempotencyKey'],
              equals: parsed.idempotencyKey,
            },
          },
          select: {
            id: true,
            referenceId: true,
            currentStatus: true,
            createdAt: true,
          },
        })
        if (duplicate) {
          res.status(200).json({
            success: true,
            message: 'Your enquiry has been submitted successfully.',
            referenceId: duplicate.referenceId,
            application: duplicate,
          })
          return
        }
      }

      const referenceId = await generateUniqueReferenceId()
      try {
        result = await prisma.$transaction(async (tx) => {
      let customerUser = existingUser

      if (!customerUser) {
        let emailToSet = normalizedEmail
        if (emailToSet) {
          const emailTaken = await tx.user.findUnique({
            where: { email: emailToSet },
            select: { id: true },
          })
          if (emailTaken) emailToSet = null
        }

        customerUser = await tx.user.create({
          data: {
            fullName: parsed.fullName,
            mobile,
            email: emailToSet,
            role: Role.CUSTOMER,
            isActive: true,
            customerProfile: {
              create: {
                city: parsed.city?.trim() || null,
                preferredContactTime: parsed.preferredContactTime?.trim() || null,
              },
            },
          },
          include: { customerProfile: true },
        })
      } else if (!customerUser.customerProfile) {
        const profile = await tx.customerProfile.create({
          data: {
            userId: customerUser.id,
            city: parsed.city?.trim() || null,
            preferredContactTime: parsed.preferredContactTime?.trim() || null,
          },
        })
        customerUser = { ...customerUser, customerProfile: profile }
      } else if (!customerUser.customerProfile.city && parsed.city?.trim()) {
        const profile = await tx.customerProfile.update({
          where: { id: customerUser.customerProfile.id },
          data: {
            city: parsed.city.trim(),
            preferredContactTime:
              customerUser.customerProfile.preferredContactTime ||
              parsed.preferredContactTime?.trim() ||
              null,
          },
        })
        customerUser = { ...customerUser, customerProfile: profile }
      }

      const application = await tx.application.create({
        data: {
          referenceId,
          customerId: customerUser.customerProfile!.id,
          serviceId: service.id,
          submittedFormData: {
            fullName: parsed.fullName,
            mobile,
            email: normalizedEmail,
            city: parsed.city?.trim() || null,
            preferredContactTime: parsed.preferredContactTime?.trim() || null,
            ...(parsed.extraDetails ? { extraDetails: parsed.extraDetails } : {}),
            ...(parsed.idempotencyKey ? { idempotencyKey: parsed.idempotencyKey } : {}),
            consentGiven: true,
          },
          preferredContactTime: parsed.preferredContactTime?.trim() || null,
          additionalMessage: parsed.message?.trim() || null,
          currentStatus: ApplicationStatus.NEW,
          checklistSnapshot,
          statusHistory: {
            create: {
              fromStatus: null,
              toStatus: ApplicationStatus.NEW,
              remarks: 'Enquiry submitted via website',
            },
          },
        },
        select: {
          id: true,
          referenceId: true,
          currentStatus: true,
          createdAt: true,
        },
      })

      // Notify customer
      await tx.notification.create({
        data: {
          userId: customerUser.id,
          type: NotificationType.NEW_APPLICATION,
          title: `Enquiry ${referenceId} Received`,
          message: `We have received your ${service.name} enquiry. Our team will reach out shortly.`,
          metadata: { applicationId: application.id, referenceId },
        },
      })

      // Notify all active Super Admins without exposing sensitive customer info
      const superAdmins = await tx.user.findMany({
        where: { role: Role.SUPER_ADMIN, isActive: true },
        select: { id: true },
      })

      if (superAdmins.length > 0) {
        await tx.notification.createMany({
          data: superAdmins.map((admin) => ({
            userId: admin.id,
            type: NotificationType.NEW_APPLICATION,
            title: `New Enquiry: ${referenceId}`,
            message: `A new ${service.name} enquiry (${referenceId}) has been submitted.`,
            metadata: { applicationId: application.id, referenceId },
          })),
        })
      }

      await tx.auditLog.create({
        data: {
          actorId: customerUser.id,
          action: 'APPLICATION_SUBMITTED',
          entityType: 'Application',
          entityId: application.id,
          metadata: { referenceId, serviceId: service.id },
          ipAddress: req.ip ?? null,
          userAgent: req.get('user-agent') ?? null,
        },
      })

      return application
        })
        break
      } catch (txErr) {
        if (
          txErr instanceof Prisma.PrismaClientKnownRequestError &&
          txErr.code === 'P2002' &&
          attempt < 3
        ) {
          continue
        }
        throw txErr
      }
    }

    if (!result) {
      throw new AppError('Unable to generate unique reference ID, please retry', 500)
    }

    res.status(201).json({
      success: true,
      message: 'Your enquiry has been submitted successfully.',
      referenceId: result.referenceId,
      application: result,
    })
}

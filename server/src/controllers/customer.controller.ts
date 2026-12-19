import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { NextFunction, Request, Response } from 'express'
import { ApplicationStatus } from '@prisma/client'
import { z } from 'zod'
import { prisma } from '../config/db'
import { env } from '../config/env'
import { AppError } from '../utils/AppError'

export const PROFILE_PHOTOS_DIR = path.resolve(__dirname, '../../storage/profile-photos')
const MAX_PROFILE_PHOTO_BYTES = 2 * 1024 * 1024 // 2 MB

const ALLOWED_IMAGE_MIME: Record<string, 'jpg' | 'png' | 'webp'> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  email: z.string().trim().email('Enter a valid email address').max(254).nullable().optional().or(z.literal('')),
  city: z.string().trim().max(100).nullable().optional().or(z.literal('')),
  state: z.string().trim().max(100).nullable().optional().or(z.literal('')),
  occupation: z.string().trim().max(100).nullable().optional().or(z.literal('')),
  preferredContactTime: z.string().trim().max(100).nullable().optional().or(z.literal('')),
})

const uploadPhotoSchema = z.object({
  mimeType: z.string().min(1),
  dataBase64: z.string().min(1),
})

function hasValidImageSignature(buffer: Buffer, ext: 'jpg' | 'png' | 'webp'): boolean {
  if (buffer.length < 12) return false
  if (ext === 'jpg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  }
  if (ext === 'png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    )
  }
  return (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  )
}

async function deleteProfilePhotoFile(photoUrl: string | null | undefined) {
  if (!photoUrl) return
  const filename = path.basename(photoUrl)
  if (!filename || filename.includes('..')) return
  const fullPath = path.join(PROFILE_PHOTOS_DIR, filename)
  await fs.unlink(fullPath).catch(() => undefined)
}

const ACTIVE_STATUSES: ApplicationStatus[] = [
  ApplicationStatus.NEW,
  ApplicationStatus.CONTACT_PENDING,
  ApplicationStatus.CONTACTED,
  ApplicationStatus.DOCUMENTS_PENDING,
  ApplicationStatus.DOCUMENTS_RECEIVED,
  ApplicationStatus.IN_PROGRESS,
  ApplicationStatus.SUBMITTED_TO_PARTNER,
]

export async function getCustomerDashboard(req: Request, res: Response, next: NextFunction) {
  try {
    const customerProfileId = req.user?.customerProfile?.id
    if (!customerProfileId) {
      throw new AppError('Customer profile not found', 404)
    }

    const [totalApplications, activeApplications, completedApplications, unreadNotifications, recentApplications] =
      await Promise.all([
        prisma.application.count({ where: { customerId: customerProfileId } }),
        prisma.application.count({
          where: { customerId: customerProfileId, currentStatus: { in: ACTIVE_STATUSES } },
        }),
        prisma.application.count({
          where: { customerId: customerProfileId, currentStatus: ApplicationStatus.COMPLETED },
        }),
        prisma.notification.count({ where: { userId: req.user!.id, isRead: false } }),
        prisma.application.findMany({
          where: { customerId: customerProfileId },
          orderBy: { updatedAt: 'desc' },
          take: 5,
          select: {
            id: true,
            referenceId: true,
            currentStatus: true,
            preferredContactTime: true,
            createdAt: true,
            updatedAt: true,
            service: {
              select: {
                id: true,
                name: true,
                slug: true,
                category: { select: { name: true } },
              },
            },
          },
        }),
      ])

    res.status(200).json({
      success: true,
      stats: {
        totalApplications,
        activeApplications,
        completedApplications,
        unreadNotifications,
      },
      recentApplications,
    })
  } catch (err) {
    next(err)
  }
}

export async function getCustomerApplications(req: Request, res: Response, next: NextFunction) {
  try {
    const customerProfileId = req.user?.customerProfile?.id
    if (!customerProfileId) {
      throw new AppError('Customer profile not found', 404)
    }

    const applications = await prisma.application.findMany({
      where: { customerId: customerProfileId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        referenceId: true,
        currentStatus: true,
        preferredContactTime: true,
        createdAt: true,
        updatedAt: true,
        service: {
          select: {
            id: true,
            name: true,
            slug: true,
            category: { select: { name: true } },
          },
        },
      },
    })

    res.status(200).json({
      success: true,
      applications,
    })
  } catch (err) {
    next(err)
  }
}

export async function getCustomerApplicationDetail(req: Request, res: Response, next: NextFunction) {
  try {
    const applicationId = String(req.params.id)

    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      select: {
        id: true,
        referenceId: true,
        currentStatus: true,
        preferredContactTime: true,
        additionalMessage: true,
        submittedFormData: true,
        checklistSnapshot: true,
        createdAt: true,
        updatedAt: true,
        service: {
          select: {
            id: true,
            name: true,
            slug: true,
            shortDescription: true,
            category: { select: { name: true } },
          },
        },
        statusHistory: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            fromStatus: true,
            toStatus: true,
            remarks: true,
            createdAt: true,
          },
        },
      },
    })

    if (!application) {
      throw new AppError('Application not found', 404)
    }

    res.status(200).json({
      success: true,
      application,
    })
  } catch (err) {
    next(err)
  }
}

export async function getCustomerNotifications(req: Request, res: Response, next: NextFunction) {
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
      prisma.notification.count({
        where: { userId, isRead: false },
      }),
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

export async function markCustomerNotificationRead(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id
    const notificationId = String(req.params.id)

    const existing = await prisma.notification.findUnique({
      where: { id: notificationId },
      select: { id: true, userId: true, isRead: true },
    })

    if (!existing) {
      throw new AppError('Notification not found', 404)
    }

    if (existing.userId !== userId) {
      throw new AppError('Forbidden: you do not have access to this notification', 403)
    }

    const updated = await prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true, readAt: existing.isRead ? undefined : new Date() },
      select: {
        id: true,
        isRead: true,
        readAt: true,
      },
    })

    res.status(200).json({
      success: true,
      notification: updated,
    })
  } catch (err) {
    next(err)
  }
}

export async function markAllCustomerNotificationsRead(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id

    await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    })

    res.status(200).json({
      success: true,
      message: 'All notifications marked as read',
    })
  } catch (err) {
    next(err)
  }
}

export async function getCustomerProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        fullName: true,
        email: true,
        mobile: true,
        role: true,
        createdAt: true,
        customerProfile: {
          select: {
            id: true,
            city: true,
            state: true,
            occupation: true,
            preferredContactTime: true,
            profilePhotoUrl: true,
            updatedAt: true,
          },
        },
      },
    })

    if (!user || !user.customerProfile) {
      throw new AppError('Customer profile not found', 404)
    }

    res.status(200).json({
      success: true,
      profile: user,
    })
  } catch (err) {
    next(err)
  }
}

export async function updateCustomerProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = updateProfileSchema.parse(req.body)
    const userId = req.user!.id
    const normalizedEmail = parsed.email?.trim() ? parsed.email.trim().toLowerCase() : null

    if (normalizedEmail) {
      const existingEmailUser = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: { id: true },
      })
      if (existingEmailUser && existingEmailUser.id !== userId) {
        throw new AppError('This email address is already in use', 409)
      }
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        fullName: parsed.fullName,
        email: normalizedEmail,
        customerProfile: {
          update: {
            city: parsed.city?.trim() || null,
            state: parsed.state?.trim() || null,
            occupation: parsed.occupation?.trim() || null,
            preferredContactTime: parsed.preferredContactTime?.trim() || null,
          },
        },
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        mobile: true,
        role: true,
        createdAt: true,
        customerProfile: {
          select: {
            id: true,
            city: true,
            state: true,
            occupation: true,
            preferredContactTime: true,
            profilePhotoUrl: true,
            updatedAt: true,
          },
        },
      },
    })

    await prisma.auditLog.create({
      data: {
        actorId: userId,
        action: 'CUSTOMER_PROFILE_UPDATED',
        entityType: 'CustomerProfile',
        entityId: updated.customerProfile?.id ?? null,
        ipAddress: req.ip ?? null,
        userAgent: req.get('user-agent') ?? null,
      },
    })

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      profile: updated,
    })
  } catch (err) {
    next(err)
  }
}

export async function uploadCustomerProfilePhoto(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = uploadPhotoSchema.parse(req.body)
    const ext = ALLOWED_IMAGE_MIME[parsed.mimeType.toLowerCase()]
    if (!ext) {
      throw new AppError('Only JPG, JPEG, PNG, or WebP profile photos are allowed', 400)
    }

    const rawBase64 = parsed.dataBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '')
    const buffer = Buffer.from(rawBase64, 'base64')

    if (buffer.length === 0 || buffer.length > MAX_PROFILE_PHOTO_BYTES) {
      throw new AppError('Profile photo must be a valid image under 2 MB', 400)
    }

    if (!hasValidImageSignature(buffer, ext)) {
      throw new AppError('File content does not match the allowed image format (JPG, PNG, or WebP)', 400)
    }

    await fs.mkdir(PROFILE_PHOTOS_DIR, { recursive: true })

    const filename = `${req.user!.id}-${crypto.randomUUID()}.${ext}`
    const destination = path.join(PROFILE_PHOTOS_DIR, filename)
    await fs.writeFile(destination, buffer)

    const previousUrl = req.user?.customerProfile?.profilePhotoUrl
    const profilePhotoUrl = `${env.API_PREFIX}/uploads/profile-photos/${filename}`

    const updatedProfile = await prisma.customerProfile.update({
      where: { userId: req.user!.id },
      data: { profilePhotoUrl },
      select: {
        id: true,
        profilePhotoUrl: true,
        updatedAt: true,
      },
    })

    await deleteProfilePhotoFile(previousUrl)

    await prisma.auditLog.create({
      data: {
        actorId: req.user!.id,
        action: 'CUSTOMER_PROFILE_PHOTO_UPDATED',
        entityType: 'CustomerProfile',
        entityId: updatedProfile.id,
        ipAddress: req.ip ?? null,
        userAgent: req.get('user-agent') ?? null,
      },
    })

    res.status(200).json({
      success: true,
      message: 'Profile photo updated successfully',
      profilePhotoUrl: updatedProfile.profilePhotoUrl,
    })
  } catch (err) {
    next(err)
  }
}

export async function removeCustomerProfilePhoto(req: Request, res: Response, next: NextFunction) {
  try {
    const previousUrl = req.user?.customerProfile?.profilePhotoUrl

    const updatedProfile = await prisma.customerProfile.update({
      where: { userId: req.user!.id },
      data: { profilePhotoUrl: null },
      select: { id: true },
    })

    await deleteProfilePhotoFile(previousUrl)

    await prisma.auditLog.create({
      data: {
        actorId: req.user!.id,
        action: 'CUSTOMER_PROFILE_PHOTO_REMOVED',
        entityType: 'CustomerProfile',
        entityId: updatedProfile.id,
        ipAddress: req.ip ?? null,
        userAgent: req.get('user-agent') ?? null,
      },
    })

    res.status(200).json({
      success: true,
      message: 'Profile photo removed',
    })
  } catch (err) {
    next(err)
  }
}

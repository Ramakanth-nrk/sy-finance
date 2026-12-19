import { NextFunction, Request, Response } from 'express'
import { prisma } from '../config/db'
import { AppError } from '../utils/AppError'

export async function getNotifications(req: Request, res: Response, next: NextFunction) {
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
          metadata: true,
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

export async function markNotificationRead(req: Request, res: Response, next: NextFunction) {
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
      select: { id: true, isRead: true, readAt: true },
    })

    res.status(200).json({
      success: true,
      notification: updated,
    })
  } catch (err) {
    next(err)
  }
}

export async function markAllNotificationsRead(req: Request, res: Response, next: NextFunction) {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user!.id, isRead: false },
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

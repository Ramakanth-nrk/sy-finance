import { Router } from 'express'
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../controllers/notification.controller'
import { authenticate } from '../middlewares/auth.middleware'

const notificationRouter = Router()

notificationRouter.use(authenticate)

notificationRouter.get('/', getNotifications)
notificationRouter.patch('/read-all', markAllNotificationsRead)
notificationRouter.patch('/:id/read', markNotificationRead)

export default notificationRouter

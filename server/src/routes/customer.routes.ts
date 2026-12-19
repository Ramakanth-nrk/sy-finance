import { Router } from 'express'
import { Role } from '@prisma/client'
import { prisma } from '../config/db'
import {
  getCustomerApplicationDetail,
  getCustomerApplications,
  getCustomerDashboard,
  getCustomerNotifications,
  getCustomerProfile,
  markAllCustomerNotificationsRead,
  markCustomerNotificationRead,
  removeCustomerProfilePhoto,
  updateCustomerProfile,
  uploadCustomerProfilePhoto,
} from '../controllers/customer.controller'
import { createCustomerApplication } from '../controllers/application.controller'
import {
  createCustomerCreditHealthRequest,
  getCustomerCreditHealthRequestDetail,
  getCustomerCreditHealthRequests,
  getCustomerCreditHealthServices,
} from '../controllers/creditHealth.controller'
import { authenticate } from '../middlewares/auth.middleware'
import { requireRole, verifyCustomerOwnership } from '../middlewares/rbac.middleware'

const customerRouter = Router()

customerRouter.use(authenticate, requireRole(Role.CUSTOMER))

customerRouter.get('/dashboard', getCustomerDashboard)
customerRouter.get('/applications', getCustomerApplications)
customerRouter.post('/applications', createCustomerApplication)
customerRouter.get(
  '/applications/:id',
  verifyCustomerOwnership(async (req) => {
    const app = await prisma.application.findUnique({
      where: { id: String(req.params.id) },
      select: { customerId: true },
    })
    return app?.customerId ?? null
  }),
  getCustomerApplicationDetail,
)

customerRouter.get('/notifications', getCustomerNotifications)
customerRouter.patch('/notifications/read-all', markAllCustomerNotificationsRead)
customerRouter.patch('/notifications/:id/read', markCustomerNotificationRead)

customerRouter.get('/profile', getCustomerProfile)
customerRouter.patch('/profile', updateCustomerProfile)
customerRouter.post('/profile/photo', uploadCustomerProfilePhoto)
customerRouter.delete('/profile/photo', removeCustomerProfilePhoto)

customerRouter.get('/credit-health/services', getCustomerCreditHealthServices)
customerRouter.post('/credit-health/requests', createCustomerCreditHealthRequest)
customerRouter.get('/credit-health/requests', getCustomerCreditHealthRequests)
customerRouter.get(
  '/credit-health/requests/:id',
  verifyCustomerOwnership(async (req) => {
    const item = await prisma.creditHealthRequest.findUnique({
      where: { id: String(req.params.id) },
      select: { customerId: true },
    })
    return item?.customerId ?? null
  }),
  getCustomerCreditHealthRequestDetail,
)

export default customerRouter

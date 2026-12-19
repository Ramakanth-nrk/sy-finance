import { Router } from 'express'
import { Role } from '@prisma/client'
import { prisma } from '../config/db'
import {
  addAdvisorApplicationNote,
  createAdvisorFollowUp,
  getAdvisorApplicationDetail,
  getAdvisorApplications,
  getAdvisorDashboard,
  getAdvisorFollowUps,
  getAdvisorNotifications,
  getAdvisorProfile,
  updateAdvisorApplicationStatus,
  updateAdvisorExternalCollection,
  updateAdvisorFollowUp,
} from '../controllers/advisor.controller'
import {
  addAdvisorCreditHealthNote,
  getAdvisorCreditHealthRequestDetail,
  getAdvisorCreditHealthRequests,
  updateAdvisorCreditHealthResponse,
  updateAdvisorCreditHealthStatus,
} from '../controllers/creditHealth.controller'
import { authenticate } from '../middlewares/auth.middleware'
import {
  requireAdvisorServicePermission,
  requireRole,
  verifyAdvisorScope,
} from '../middlewares/rbac.middleware'

const advisorRouter = Router()

advisorRouter.use(authenticate, requireRole(Role.ADVISOR))

const guardAssignedAndPermitted = [
  verifyAdvisorScope((req) => String(req.params.id)),
  requireAdvisorServicePermission(async (req) => {
    const app = await prisma.application.findUnique({
      where: { id: String(req.params.id) },
      select: { serviceId: true },
    })
    return app?.serviceId ?? null
  }),
]

advisorRouter.get('/dashboard', getAdvisorDashboard)
advisorRouter.get('/applications', getAdvisorApplications)
advisorRouter.get('/applications/:id', ...guardAssignedAndPermitted, getAdvisorApplicationDetail)
advisorRouter.patch(
  '/applications/:id/status',
  ...guardAssignedAndPermitted,
  updateAdvisorApplicationStatus,
)
advisorRouter.patch(
  '/applications/:id/external-collection',
  ...guardAssignedAndPermitted,
  updateAdvisorExternalCollection,
)
advisorRouter.post('/applications/:id/notes', ...guardAssignedAndPermitted, addAdvisorApplicationNote)
advisorRouter.post(
  '/applications/:id/follow-ups',
  ...guardAssignedAndPermitted,
  createAdvisorFollowUp,
)
advisorRouter.get('/follow-ups', getAdvisorFollowUps)
advisorRouter.patch('/follow-ups/:id', updateAdvisorFollowUp)
advisorRouter.get('/notifications', getAdvisorNotifications)
advisorRouter.get('/profile', getAdvisorProfile)

advisorRouter.get('/credit-health/requests', getAdvisorCreditHealthRequests)
advisorRouter.get('/credit-health/requests/:id', getAdvisorCreditHealthRequestDetail)
advisorRouter.patch('/credit-health/requests/:id/status', updateAdvisorCreditHealthStatus)
advisorRouter.patch('/credit-health/requests/:id/response', updateAdvisorCreditHealthResponse)
advisorRouter.post('/credit-health/requests/:id/notes', addAdvisorCreditHealthNote)

export default advisorRouter

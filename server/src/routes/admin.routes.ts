import { Router } from 'express'
import { Role } from '@prisma/client'
import {
  addAdminApplicationNote,
  assignAdminApplication,
  createAdminAdvisor,
  createAdminCategory,
  createAdminChecklistItem,
  createAdminFollowUp,
  createAdminService,
  deleteAdminChecklistItem,
  getAdminAdvisorDetail,
  getAdminAdvisors,
  getAdminApplicationDetail,
  getAdminApplications,
  getAdminCategories,
  getAdminCustomerDetail,
  getAdminCustomers,
  getAdminDashboard,
  getAdminFollowUps,
  getAdminReports,
  getAdminServiceChecklists,
  getAdminServices,
  reorderAdminChecklistItems,
  updateAdminAdvisor,
  updateAdminAdvisorServices,
  updateAdminAdvisorStatus,
  updateAdminApplicationStatus,
  updateAdminCategory,
  updateAdminChecklistItem,
  updateAdminExternalCollection,
  updateAdminFollowUp,
  updateAdminService,
  updateAdminServiceStatus,
} from '../controllers/admin.controller'
import {
  addAdminCreditHealthNote,
  assignAdminCreditHealthAdvisor,
  createAdminCreditHealthService,
  getAdminCreditHealthRequestDetail,
  getAdminCreditHealthRequests,
  getAdminCreditHealthServices,
  updateAdminCreditHealthService,
  updateAdminCreditHealthStatus,
} from '../controllers/creditHealth.controller'
import { authenticate } from '../middlewares/auth.middleware'
import { requireRole } from '../middlewares/rbac.middleware'

const adminRouter = Router()

adminRouter.use(authenticate, requireRole(Role.SUPER_ADMIN))

adminRouter.get('/dashboard', getAdminDashboard)
adminRouter.get('/applications', getAdminApplications)
adminRouter.get('/applications/:id', getAdminApplicationDetail)
adminRouter.patch('/applications/:id/assign', assignAdminApplication)
adminRouter.patch('/applications/:id/status', updateAdminApplicationStatus)
adminRouter.patch('/applications/:id/external-collection', updateAdminExternalCollection)
adminRouter.post('/applications/:id/notes', addAdminApplicationNote)
adminRouter.post('/applications/:id/follow-ups', createAdminFollowUp)
adminRouter.get('/follow-ups', getAdminFollowUps)
adminRouter.patch('/follow-ups/:id', updateAdminFollowUp)
adminRouter.get('/customers', getAdminCustomers)
adminRouter.get('/customers/:id', getAdminCustomerDetail)
adminRouter.get('/advisors', getAdminAdvisors)
adminRouter.post('/advisors', createAdminAdvisor)
adminRouter.get('/advisors/:id', getAdminAdvisorDetail)
adminRouter.patch('/advisors/:id', updateAdminAdvisor)
adminRouter.patch('/advisors/:id/status', updateAdminAdvisorStatus)
adminRouter.put('/advisors/:id/services', updateAdminAdvisorServices)

adminRouter.get('/categories', getAdminCategories)
adminRouter.post('/categories', createAdminCategory)
adminRouter.patch('/categories/:id', updateAdminCategory)

adminRouter.get('/services', getAdminServices)
adminRouter.post('/services', createAdminService)
adminRouter.patch('/services/:id', updateAdminService)
adminRouter.patch('/services/:id/status', updateAdminServiceStatus)

adminRouter.get('/services/:serviceId/checklists', getAdminServiceChecklists)
adminRouter.post('/services/:serviceId/checklists', createAdminChecklistItem)
adminRouter.put('/services/:serviceId/checklists/reorder', reorderAdminChecklistItems)
adminRouter.patch('/checklists/:id', updateAdminChecklistItem)
adminRouter.delete('/checklists/:id', deleteAdminChecklistItem)
adminRouter.get('/reports', getAdminReports)

adminRouter.get('/credit-health/requests', getAdminCreditHealthRequests)
adminRouter.get('/credit-health/requests/:id', getAdminCreditHealthRequestDetail)
adminRouter.patch('/credit-health/requests/:id/status', updateAdminCreditHealthStatus)
adminRouter.patch('/credit-health/requests/:id/assign', assignAdminCreditHealthAdvisor)
adminRouter.post('/credit-health/requests/:id/notes', addAdminCreditHealthNote)
adminRouter.get('/credit-health/services', getAdminCreditHealthServices)
adminRouter.post('/credit-health/services', createAdminCreditHealthService)
adminRouter.patch('/credit-health/services/:id', updateAdminCreditHealthService)

export default adminRouter

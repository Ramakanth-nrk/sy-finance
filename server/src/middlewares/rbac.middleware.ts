import { NextFunction, Request, Response } from 'express'
import { Role } from '@prisma/client'
import { prisma } from '../config/db'
import { AppError } from '../utils/AppError'

export function requireRole(...allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      console.warn(`[RBAC] Authorization failed (401): unauthenticated on ${req.method} ${req.originalUrl}`)
      next(new AppError('Authentication required', 401))
      return
    }

    if (!allowedRoles.includes(req.user.role)) {
      console.warn(
        `[RBAC] Role check failed (403): userId=${req.user.id}, role=${req.user.role}, allowed=${allowedRoles.join(',')}, path=${req.originalUrl}`,
      )
      next(new AppError('Forbidden: insufficient role permissions', 403))
      return
    }

    next()
  }
}

/**
 * Ensures CUSTOMER users can only access resources owned by their CustomerProfile.
 * SUPER_ADMIN bypasses ownership checks.
 */
export function verifyCustomerOwnership(
  resolveCustomerId: (req: Request) => Promise<string | null> | string | null,
) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        throw new AppError('Authentication required', 401)
      }

      if (req.user.role === Role.SUPER_ADMIN) {
        next()
        return
      }

      if (req.user.role !== Role.CUSTOMER || !req.user.customerProfile) {
        throw new AppError('Forbidden: customer access required', 403)
      }

      const targetCustomerId = await resolveCustomerId(req)
      if (!targetCustomerId || targetCustomerId !== req.user.customerProfile.id) {
        throw new AppError('Forbidden: you do not have access to this resource', 403)
      }

      next()
    } catch (err) {
      next(err)
    }
  }
}

/**
 * Ensures ADVISOR users can only access applications actively assigned to them.
 * SUPER_ADMIN bypasses assignment scope checks.
 */
export function verifyAdvisorScope(
  resolveApplicationId: (req: Request) => Promise<string | null> | string | null,
) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        throw new AppError('Authentication required', 401)
      }

      if (req.user.role === Role.SUPER_ADMIN) {
        next()
        return
      }

      if (req.user.role !== Role.ADVISOR) {
        throw new AppError('Forbidden: advisor access required', 403)
      }

      const applicationId = await resolveApplicationId(req)
      if (!applicationId) {
        throw new AppError('Application identifier is required', 400)
      }

      const assignment = await prisma.applicationAssignment.findFirst({
        where: {
          applicationId,
          advisorId: req.user.id,
          isActive: true,
        },
        select: { id: true },
      })

      if (!assignment) {
        console.warn(
          `[RBAC] Advisor scope failed (403): userId=${req.user.id}, applicationId=${applicationId}, path=${req.originalUrl}`,
        )
        throw new AppError('Forbidden: application is not assigned to you', 403)
      }

      next()
    } catch (err) {
      next(err)
    }
  }
}

/**
 * Ensures ADVISOR users have explicit permission for a given service.
 * SUPER_ADMIN bypasses service permission checks.
 */
export function requireAdvisorServicePermission(
  resolveServiceId: (req: Request) => Promise<string | null> | string | null,
) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        throw new AppError('Authentication required', 401)
      }

      if (req.user.role === Role.SUPER_ADMIN) {
        next()
        return
      }

      if (req.user.role !== Role.ADVISOR || !req.user.advisorProfile) {
        console.warn(
          `[RBAC] Advisor service permission failed (403): userId=${req.user.id}, role=${req.user.role}, hasAdvisorProfile=${Boolean(req.user.advisorProfile)}`,
        )
        throw new AppError('Forbidden: advisor access required', 403)
      }

      const serviceId = await resolveServiceId(req)
      if (!serviceId) {
        throw new AppError('Service identifier is required', 400)
      }

      const permission = await prisma.advisorServicePermission.findUnique({
        where: {
          advisorId_serviceId: {
            advisorId: req.user.advisorProfile.id,
            serviceId,
          },
        },
        select: { id: true },
      })

      if (!permission) {
        console.warn(
          `[RBAC] Advisor service permission denied (403): userId=${req.user.id}, serviceId=${serviceId}`,
        )
        throw new AppError('Forbidden: you do not have permission for this service', 403)
      }

      next()
    } catch (err) {
      next(err)
    }
  }
}

import { NextFunction, Request, Response } from 'express'
import { AdvisorProfile, CustomerProfile, Role } from '@prisma/client'
import { prisma } from '../config/db'
import { COOKIE_NAMES } from '../utils/cookies'
import { verifyAccessToken } from '../utils/crypto'
import { AppError } from '../utils/AppError'

export interface AuthenticatedUser {
  id: string
  fullName: string
  email: string | null
  mobile: string
  role: Role
  isActive: boolean
  customerProfile: CustomerProfile | null
  advisorProfile: AdvisorProfile | null
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser
    }
  }
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const bearer = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.slice(7).trim()
      : undefined
    const token = (req.cookies?.[COOKIE_NAMES.accessToken] as string | undefined) || bearer

    if (!token) {
      console.warn(`[AUTH] Missing access token on ${req.method} ${req.originalUrl}`)
      throw new AppError('Authentication required', 401)
    }

    let payload: ReturnType<typeof verifyAccessToken>
    try {
      payload = verifyAccessToken(token)
    } catch {
      console.warn(`[AUTH] Invalid or expired access token on ${req.method} ${req.originalUrl}`)
      throw new AppError('Invalid or expired access token', 401)
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        fullName: true,
        email: true,
        mobile: true,
        role: true,
        isActive: true,
        customerProfile: true,
        advisorProfile: true,
      },
    })

    if (!user || !user.isActive) {
      console.warn(
        `[AUTH] Account inactive or missing during authenticate (userId=${payload.sub}, found=${Boolean(user)}, isActive=${user?.isActive ?? false})`,
      )
      throw new AppError('Account is inactive or not found', 401)
    }

    req.user = user
    next()
  } catch (err) {
    next(err)
  }
}

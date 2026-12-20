import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'
import { Request, Response, NextFunction } from 'express'
import { Role } from '@prisma/client'
import { z } from 'zod'
import { prisma } from '../config/db'
import { env } from '../config/env'
import {
  clearStagingOtpForTesting,
  getStagingOtpForTesting,
  smsProvider,
} from '../services/sms.service'
import { AppError } from '../utils/AppError'
import { clearAuthCookies, COOKIE_NAMES, setAuthCookies, setCsrfCookie } from '../utils/cookies'
import {
  generateNumericOtp,
  generateRandomToken,
  hashToken,
  normalizeMobile,
  signAccessToken,
} from '../utils/crypto'

const requestOtpSchema = z.object({
  mobile: z.string().min(10, 'Valid mobile number is required').max(20),
})

const verifyOtpSchema = z.object({
  mobile: z.string().min(10, 'Valid mobile number is required').max(20),
  otp: z.string().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
  fullName: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email('Valid email is required').max(254).optional().or(z.literal('')),
})

const staffLoginSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
})

function sanitizeUser(user: {
  id: string
  fullName: string
  email: string | null
  mobile: string
  role: Role
  isActive: boolean
  customerProfile?: unknown
  advisorProfile?: unknown
}) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    mobile: user.mobile,
    role: user.role,
    isActive: user.isActive,
    customerProfile: user.customerProfile ?? null,
    advisorProfile: user.advisorProfile ?? null,
  }
}

async function issueSession(
  res: Response,
  req: Request,
  userId: string,
  role: Role,
) {
  const accessToken = signAccessToken(userId, role)
  const rawRefreshToken = generateRandomToken(48)
  const refreshTokenHash = hashToken(rawRefreshToken)
  const csrfToken = generateRandomToken(24)
  const familyId = crypto.randomUUID()
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000)

  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash: refreshTokenHash,
      familyId,
      expiresAt,
      userAgent: req.get('user-agent') ?? null,
      ipAddress: req.ip ?? null,
    },
  })

  setAuthCookies(res, accessToken, rawRefreshToken, csrfToken)
  return csrfToken
}

function isAllowlistedTestMobile(mobile: string): boolean {
  const normalized = mobile.replace(/\D/g, '')
  const last10 = normalized.length >= 10 ? normalized.slice(-10) : normalized
  return env.OTP_TEST_ALLOWLIST.some((entry) => {
    if (entry === normalized) return true
    if (entry.length === 10 && normalized === `91${entry}`) return true
    if (normalized.length === 10 && entry === `91${normalized}`) return true
    return entry.length === 10 && last10 === entry && normalized.length === 12 && normalized.startsWith('91')
  })
}

export function getCsrfToken(req: Request, res: Response) {
  const existing = req.cookies?.[COOKIE_NAMES.csrfToken]
  const csrfToken =
    typeof existing === 'string' && existing.length >= 16
      ? existing
      : generateRandomToken(24)

  setCsrfCookie(res, csrfToken)

  res.status(200).json({
    success: true,
    csrfToken,
  })
}

export async function requestCustomerOtp(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = requestOtpSchema.parse(req.body)
    const mobile = normalizeMobile(parsed.mobile)

    if (!/^\d{10,15}$/.test(mobile)) {
      throw new AppError('Enter a valid mobile number (10 to 15 digits)', 400)
    }

    const existingUser = await prisma.user.findUnique({
      where: { mobile },
      select: { id: true, role: true, isActive: true },
    })

    if (existingUser && existingUser.role !== Role.CUSTOMER) {
      throw new AppError('Please use staff login for staff accounts', 403)
    }

    if (existingUser && !existingUser.isActive) {
      throw new AppError('Your account is currently inactive. Please contact support.', 403)
    }

    const latestOtp = await prisma.otpVerification.findFirst({
      where: { mobile },
      orderBy: { createdAt: 'desc' },
    })

    if (latestOtp) {
      const elapsedSeconds = Math.floor((Date.now() - latestOtp.lastSentAt.getTime()) / 1000)
      if (elapsedSeconds < env.OTP_RESEND_COOLDOWN_SECONDS) {
        const retryAfterSeconds = env.OTP_RESEND_COOLDOWN_SECONDS - elapsedSeconds
        throw new AppError(
          `Please wait ${retryAfterSeconds} seconds before requesting another OTP`,
          429,
          { retryAfterSeconds },
        )
      }
    }

    const isTestMode = env.OTP_DELIVERY_MODE === 'test'
    let otp: string

    if (isTestMode) {
      const hasAllowlist = env.OTP_TEST_ALLOWLIST.length > 0
      if (env.APP_ENV === 'production' && !hasAllowlist) {
        throw new AppError(
          'Universal test OTP mode is disabled in production. Use APP_ENV=staging or configure OTP_TEST_PHONE_NUMBERS.',
          403,
        )
      }
      if (hasAllowlist && !isAllowlistedTestMobile(mobile)) {
        throw new AppError(
          'SMS delivery is currently in test mode. Only allowlisted test mobile numbers can request an OTP.',
          403,
        )
      }
      otp = env.OTP_TEST_CODE
    } else {
      otp = generateNumericOtp(6)
    }

    const otpHash = hashToken(otp)
    const expiresAt = new Date(Date.now() + env.OTP_EXPIRY_MINUTES * 60 * 1000)

    await prisma.otpVerification.create({
      data: {
        userId: existingUser?.id ?? null,
        mobile,
        otpHash,
        expiresAt,
        maxAttempts: env.OTP_MAX_ATTEMPTS,
      },
    })

    await smsProvider.sendOtp(mobile, otp, env.OTP_EXPIRY_MINUTES)

    res.status(200).json({
      success: true,
      message: isTestMode ? 'Test OTP generated' : 'OTP sent successfully',
      expiresInMinutes: env.OTP_EXPIRY_MINUTES,
      otpDeliveryMode: env.OTP_DELIVERY_MODE,
      ...(isTestMode ? { testOtp: otp } : {}),
      ...(!isTestMode && env.APP_ENV === 'development' ? { developmentOtp: otp } : {}),
    })
  } catch (err) {
    next(err)
  }
}

export async function verifyCustomerOtp(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = verifyOtpSchema.parse(req.body)
    const mobile = normalizeMobile(parsed.mobile)

    const otpRecord = await prisma.otpVerification.findFirst({
      where: { mobile, verifiedAt: null },
      orderBy: { createdAt: 'desc' },
    })

    if (!otpRecord) {
      throw new AppError('No active OTP found for this mobile number', 400)
    }

    if (otpRecord.expiresAt < new Date()) {
      throw new AppError('OTP has expired. Please request a new one.', 400)
    }

    if (otpRecord.attempts >= otpRecord.maxAttempts) {
      throw new AppError('Maximum OTP verification attempts exceeded. Please request a new OTP.', 429)
    }

    const candidateHash = hashToken(parsed.otp)
    if (candidateHash !== otpRecord.otpHash) {
      await prisma.otpVerification.update({
        where: { id: otpRecord.id },
        data: { attempts: { increment: 1 } },
      })
      throw new AppError('Invalid OTP', 400)
    }

    const now = new Date()

    const user = await prisma.$transaction(async (tx) => {
      await tx.otpVerification.update({
        where: { id: otpRecord.id },
        data: { verifiedAt: now },
      })

      let customer = await tx.user.findUnique({
        where: { mobile },
        include: { customerProfile: true },
      })

      if (customer && customer.role !== Role.CUSTOMER) {
        throw new AppError('Please use staff login for staff accounts', 403)
      }

      if (customer && !customer.isActive) {
        throw new AppError('Account is inactive. Please contact support.', 403)
      }

      if (!customer) {
        const normalizedEmail = parsed.email?.trim() ? parsed.email.trim().toLowerCase() : null
        if (normalizedEmail) {
          const emailInUse = await tx.user.findUnique({
            where: { email: normalizedEmail },
            select: { id: true },
          })
          if (emailInUse) {
            throw new AppError('This email address is already associated with another account', 409)
          }
        }

        customer = await tx.user.create({
          data: {
            fullName: parsed.fullName || 'Customer',
            mobile,
            email: normalizedEmail,
            role: Role.CUSTOMER,
            isActive: true,
            mobileVerifiedAt: now,
            customerProfile: {
              create: {},
            },
          },
          include: { customerProfile: true },
        })
      } else {
        customer = await tx.user.update({
          where: { id: customer.id },
          data: {
            mobileVerifiedAt: customer.mobileVerifiedAt ?? now,
            ...(parsed.fullName && customer.fullName === 'Customer'
              ? { fullName: parsed.fullName }
              : {}),
            ...(customer.customerProfile
              ? {}
              : { customerProfile: { create: {} } }),
          },
          include: { customerProfile: true },
        })
      }

      return customer
    })

    const csrfToken = await issueSession(res, req, user.id, user.role)
    clearStagingOtpForTesting(mobile)

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: 'CUSTOMER_OTP_LOGIN',
        entityType: 'User',
        entityId: user.id,
        ipAddress: req.ip ?? null,
        userAgent: req.get('user-agent') ?? null,
      },
    })

    res.status(200).json({
      success: true,
      message: 'Authentication successful',
      csrfToken,
      user: sanitizeUser(user),
    })
  } catch (err) {
    next(err)
  }
}

export async function staffLogin(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = staffLoginSchema.parse(req.body)
    const email = parsed.email.toLowerCase()

    const user = await prisma.user.findUnique({
      where: { email },
      include: { advisorProfile: true },
    })

    if (!user) {
      console.warn(`[AUTH] Staff login failed: account not found (email=${email})`)
      throw new AppError('Invalid email or password', 401)
    }

    if (!user.passwordHash) {
      console.warn(`[AUTH] Staff login failed: no password hash configured (userId=${user.id})`)
      throw new AppError('Invalid email or password', 401)
    }

    if (user.role !== Role.SUPER_ADMIN && user.role !== Role.ADVISOR) {
      console.warn(`[AUTH] Staff login rejected: non-staff role=${user.role} (userId=${user.id})`)
      throw new AppError('Forbidden: staff access required', 403)
    }

    if (!user.isActive) {
      console.warn(`[AUTH] Staff login rejected: inactive account (userId=${user.id}, role=${user.role})`)
      throw new AppError('Account is inactive. Please contact an administrator.', 403)
    }

    const passwordValid = await bcrypt.compare(parsed.password, user.passwordHash)
    if (!passwordValid) {
      console.warn(`[AUTH] Staff login failed: invalid password (userId=${user.id}, role=${user.role})`)
      throw new AppError('Invalid email or password', 401)
    }

    const csrfToken = await issueSession(res, req, user.id, user.role)
    console.info(`[AUTH] Staff login succeeded: userId=${user.id}, role=${user.role}`)

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: 'STAFF_LOGIN',
        entityType: 'User',
        entityId: user.id,
        ipAddress: req.ip ?? null,
        userAgent: req.get('user-agent') ?? null,
      },
    })

    res.status(200).json({
      success: true,
      message: 'Staff login successful',
      csrfToken,
      user: sanitizeUser(user),
    })
  } catch (err) {
    next(err)
  }
}

export async function refreshSession(req: Request, res: Response, next: NextFunction) {
  try {
    const rawRefreshToken = req.cookies?.[COOKIE_NAMES.refreshToken] as string | undefined
    if (!rawRefreshToken) {
      console.warn('[AUTH] /auth/refresh failed (401): refresh cookie missing')
      throw new AppError('Refresh token is missing', 401)
    }

    const tokenHash = hashToken(rawRefreshToken)
    const storedToken = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            customerProfile: true,
            advisorProfile: true,
          },
        },
      },
    })

    if (!storedToken) {
      clearAuthCookies(res)
      console.warn('[AUTH] /auth/refresh failed (401): refresh token not found')
      throw new AppError('Invalid refresh token', 401)
    }

    // Reuse detection: if an already-revoked token is presented, revoke the entire token family.
    if (storedToken.revokedAt) {
      await prisma.refreshToken.updateMany({
        where: { familyId: storedToken.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      })
      clearAuthCookies(res)
      console.warn(`[AUTH] /auth/refresh failed (401): token reuse detected (userId=${storedToken.userId})`)
      throw new AppError('Refresh token reuse detected. Please log in again.', 401)
    }

    if (storedToken.expiresAt < new Date() || !storedToken.user.isActive) {
      await prisma.refreshToken.update({
        where: { id: storedToken.id },
        data: { revokedAt: new Date() },
      })
      clearAuthCookies(res)
      console.warn(
        `[AUTH] /auth/refresh failed (401): expired or inactive user (userId=${storedToken.userId}, isActive=${storedToken.user.isActive})`,
      )
      throw new AppError('Refresh token expired or account inactive', 401)
    }

    const newAccessToken = signAccessToken(storedToken.user.id, storedToken.user.role)
    const newRawRefreshToken = generateRandomToken(48)
    const newRefreshTokenHash = hashToken(newRawRefreshToken)
    const newCsrfToken = generateRandomToken(24)
    const newExpiresAt = new Date(
      Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    )

    await prisma.$transaction([
      prisma.refreshToken.update({
        where: { id: storedToken.id },
        data: {
          revokedAt: new Date(),
          replacedByTokenHash: newRefreshTokenHash,
        },
      }),
      prisma.refreshToken.create({
        data: {
          userId: storedToken.user.id,
          tokenHash: newRefreshTokenHash,
          familyId: storedToken.familyId,
          expiresAt: newExpiresAt,
          userAgent: req.get('user-agent') ?? null,
          ipAddress: req.ip ?? null,
        },
      }),
    ])

    setAuthCookies(res, newAccessToken, newRawRefreshToken, newCsrfToken)
    console.info(`[AUTH] /auth/refresh succeeded (200): userId=${storedToken.user.id}, role=${storedToken.user.role}`)

    res.status(200).json({
      success: true,
      message: 'Session refreshed',
      csrfToken: newCsrfToken,
      user: sanitizeUser(storedToken.user),
    })
  } catch (err) {
    next(err)
  }
}

export async function logout(req: Request, res: Response, next: NextFunction) {
  try {
    const rawRefreshToken = req.cookies?.[COOKIE_NAMES.refreshToken] as string | undefined
    if (rawRefreshToken) {
      const tokenHash = hashToken(rawRefreshToken)
      await prisma.refreshToken.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      })
    }

    clearAuthCookies(res)

    res.status(200).json({
      success: true,
      message: 'Logged out successfully',
    })
  } catch (err) {
    next(err)
  }
}

export async function getMe(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      console.warn('[AUTH] /auth/me failed (401): unauthenticated request')
      throw new AppError('Authentication required', 401)
    }

    console.info(`[AUTH] /auth/me succeeded (200): userId=${req.user.id}, role=${req.user.role}`)

    res.status(200).json({
      success: true,
      user: sanitizeUser(req.user),
    })
  } catch (err) {
    next(err)
  }
}

/**
 * Restricted staging-only OTP inspection endpoint for QA/automated testing without an SMS gateway.
 * Returns 404 in development and production, and requires X-Staging-Otp-Key in staging.
 */
export async function getStagingTestOtp(req: Request, res: Response, next: NextFunction) {
  try {
    if (env.APP_ENV !== 'staging') {
      throw new AppError('Not found', 404)
    }

    const configuredKey = env.STAGING_OTP_TEST_KEY
    const providedKey = req.get('x-staging-otp-key') ?? ''

    if (
      !configuredKey ||
      providedKey.length !== configuredKey.length ||
      !crypto.timingSafeEqual(Buffer.from(configuredKey), Buffer.from(providedKey))
    ) {
      throw new AppError('Forbidden: invalid staging test key', 403)
    }

    const mobile = normalizeMobile(String(req.params.mobile ?? ''))
    const entry = getStagingOtpForTesting(mobile)
    if (!entry) {
      throw new AppError('No active staging OTP found for this mobile number', 404)
    }

    res.status(200).json({
      success: true,
      mobile,
      otp: entry.otp,
      expiresAt: new Date(entry.expiresAt).toISOString(),
    })
  } catch (err) {
    next(err)
  }
}

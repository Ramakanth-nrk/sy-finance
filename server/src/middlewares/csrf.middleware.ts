import crypto from 'node:crypto'
import { NextFunction, Request, Response } from 'express'
import { COOKIE_NAMES } from '../utils/cookies'
import { AppError } from '../utils/AppError'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * Double-submit cookie CSRF protection for cookie-authenticated state-changing requests.
 */
export function csrfProtection(req: Request, _res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    next()
    return
  }

  const hasAuthCookie =
    Boolean(req.cookies?.[COOKIE_NAMES.accessToken]) ||
    Boolean(req.cookies?.[COOKIE_NAMES.refreshToken])

  if (!hasAuthCookie) {
    next()
    return
  }

  const csrfCookie = req.cookies?.[COOKIE_NAMES.csrfToken]
  const csrfHeader = req.get('x-csrf-token')

  if (
    typeof csrfCookie !== 'string' ||
    typeof csrfHeader !== 'string' ||
    csrfCookie.length === 0 ||
    csrfCookie.length !== csrfHeader.length
  ) {
    next(new AppError('Invalid or missing CSRF token', 403))
    return
  }

  const valid = crypto.timingSafeEqual(Buffer.from(csrfCookie), Buffer.from(csrfHeader))
  if (!valid) {
    next(new AppError('Invalid CSRF token', 403))
    return
  }

  next()
}

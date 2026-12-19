import { Response } from 'express'
import { env } from '../config/env'

export const COOKIE_NAMES = {
  accessToken: 'sy_access_token',
  refreshToken: 'sy_refresh_token',
  csrfToken: 'sy_csrf_token',
} as const

const isProd = env.NODE_ENV === 'production'

export function setAuthCookies(
  res: Response,
  accessToken: string,
  refreshToken: string,
  csrfToken: string,
) {
  res.cookie(COOKIE_NAMES.accessToken, accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
    maxAge: 15 * 60 * 1000,
  })

  res.cookie(COOKIE_NAMES.refreshToken, refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: `${env.API_PREFIX}/auth`,
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  })

  res.cookie(COOKIE_NAMES.csrfToken, csrfToken, {
    httpOnly: false,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  })
}

export function clearAuthCookies(res: Response) {
  res.clearCookie(COOKIE_NAMES.accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
  })
  res.clearCookie(COOKIE_NAMES.refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: `${env.API_PREFIX}/auth`,
  })
  res.clearCookie(COOKIE_NAMES.csrfToken, {
    httpOnly: false,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
  })
}

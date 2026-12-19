import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import { Role } from '@prisma/client'
import { env } from '../config/env'

export interface AccessTokenPayload {
  sub: string
  role: Role
  type: 'access'
}

export function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex')
}

export function generateNumericOtp(length = 6): string {
  const min = 10 ** (length - 1)
  const max = 10 ** length
  return String(crypto.randomInt(min, max))
}

export function generateRandomToken(bytes = 48): string {
  return crypto.randomBytes(bytes).toString('hex')
}

export function signAccessToken(userId: string, role: Role): string {
  const payload: AccessTokenPayload = { sub: userId, role, type: 'access' }
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.ACCESS_TOKEN_TTL as jwt.SignOptions['expiresIn'],
  })
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload
  if (!decoded || decoded.type !== 'access' || !decoded.sub || !decoded.role) {
    throw new Error('Invalid access token payload')
  }
  return decoded
}

export function normalizeMobile(input: string): string {
  return input.replace(/[\s()+-]/g, '')
}

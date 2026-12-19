import fs from 'node:fs'
import path from 'node:path'
import dotenv from 'dotenv'
import { z } from 'zod'

// Load root .env once regardless of whether the server is started from /server or project root.
let envLoaded = false
if (!envLoaded) {
  const rootEnvCandidates = [
    path.resolve(__dirname, '../../../.env'),
    path.resolve(__dirname, '../../.env'),
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '../.env'),
  ]

  for (const envPath of rootEnvCandidates) {
    if (fs.existsSync(envPath)) {
      dotenv.config({ path: envPath })
      envLoaded = true
      break
    }
  }
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_ENV: z.enum(['development', 'staging', 'production']).optional(),
  PORT: z.coerce.number().int().positive().default(5000),
  API_PREFIX: z.string().min(1).default('/api/v1'),
  CORS_ORIGIN: z.string().min(1).optional(),
  FRONTEND_URL: z.string().min(1).optional(),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required in root .env'),
  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 characters'),
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 characters'),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
  OTP_EXPIRY_MINUTES: z.coerce.number().int().positive().default(5),
  OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().positive().default(60),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  OTP_DELIVERY_MODE: z.enum(['provider', 'test']).default('provider'),
  OTP_TEST_PHONE_NUMBERS: z.string().optional(),
  OTP_TEST_CODE: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'OTP_TEST_CODE must be a 6-digit code')
    .default('123456'),
  STAGING_OTP_TEST_KEY: z.string().min(16).optional(),
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors)
  throw new Error('Environment validation failed. Check your root .env file.')
}

const data = parsed.data

function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, '')
}

function buildAllowedOrigins(): string[] {
  const raw = [data.CORS_ORIGIN, data.FRONTEND_URL]
    .filter(Boolean)
    .flatMap((v) => String(v).split(','))
    .map(normalizeOrigin)
    .filter(Boolean)

  if (data.NODE_ENV === 'production') {
    raw.push('https://sy-finance-self.vercel.app')
  }

  if (raw.length === 0) {
    raw.push('http://localhost:3000')
  }

  return Array.from(new Set(raw))
}

const allowedOrigins = buildAllowedOrigins()

function parseTestPhoneAllowlist(raw?: string): string[] {
  if (!raw) return []
  return Array.from(
    new Set(
      raw
        .split(',')
        .map((n) => n.replace(/\D/g, ''))
        .filter((n) => n.length >= 10 && n.length <= 15),
    ),
  )
}

export const env = {
  ...data,
  APP_ENV:
    data.APP_ENV ??
    (data.NODE_ENV === 'production' ? 'production' : 'development'),
  CORS_ORIGIN: allowedOrigins[0],
  ALLOWED_ORIGINS: allowedOrigins,
  OTP_TEST_ALLOWLIST: parseTestPhoneAllowlist(data.OTP_TEST_PHONE_NUMBERS),
}

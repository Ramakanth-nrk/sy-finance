import { env } from '../config/env'
import { AppError } from '../utils/AppError'

export interface SmsProvider {
  sendOtp(mobile: string, otp: string, expiryMinutes: number): Promise<void>
}

interface EphemeralStagingOtp {
  otp: string
  expiresAt: number
}

// Ephemeral in-memory store used strictly when APP_ENV === 'staging' for automated/QA testing.
// Plaintext OTPs are never persisted to PostgreSQL.
const stagingOtpStore = new Map<string, EphemeralStagingOtp>()

export function getStagingOtpForTesting(mobile: string): EphemeralStagingOtp | null {
  if (env.APP_ENV !== 'staging') return null
  const entry = stagingOtpStore.get(mobile)
  if (!entry) return null
  if (Date.now() > entry.expiresAt) {
    stagingOtpStore.delete(mobile)
    return null
  }
  return entry
}

export function clearStagingOtpForTesting(mobile: string): void {
  stagingOtpStore.delete(mobile)
}

class DevelopmentSmsProvider implements SmsProvider {
  async sendOtp(mobile: string, otp: string, expiryMinutes: number): Promise<void> {
    if (env.APP_ENV === 'development') {
      console.info(`[DEV SMS] OTP for ${mobile}: ${otp} (expires in ${expiryMinutes} minutes)`)
    }
  }
}

class StagingSmsProvider implements SmsProvider {
  async sendOtp(mobile: string, otp: string, expiryMinutes: number): Promise<void> {
    if (env.APP_ENV === 'staging') {
      stagingOtpStore.set(mobile, {
        otp,
        expiresAt: Date.now() + expiryMinutes * 60 * 1000,
      })
      console.info(`[STAGING SMS] OTP generated for ${mobile} (expires in ${expiryMinutes} minutes)`)
    }
  }
}

class UnconfiguredProductionSmsProvider implements SmsProvider {
  async sendOtp(_mobile: string, _otp: string, _expiryMinutes: number): Promise<void> {
    // Integration point for a real SMS gateway (e.g., Twilio, MSG91).
    // Intentionally fails explicitly so production auth never silently succeeds without SMS delivery.
    throw new AppError('SMS delivery provider is not configured for production.', 503)
  }
}

class TestModeSmsProvider implements SmsProvider {
  async sendOtp(mobile: string, _otp: string, expiryMinutes: number): Promise<void> {
    console.info(`[TEST OTP] SMS delivery disabled; test OTP issued for allowlisted mobile (${mobile.slice(-4)}, expires in ${expiryMinutes}m)`)
  }
}

export function createSmsProvider(
  appEnv: typeof env.APP_ENV,
  deliveryMode: typeof env.OTP_DELIVERY_MODE = env.OTP_DELIVERY_MODE,
): SmsProvider {
  if (deliveryMode === 'test') {
    return new TestModeSmsProvider()
  }
  if (appEnv === 'production') {
    return new UnconfiguredProductionSmsProvider()
  }
  if (appEnv === 'staging') {
    return new StagingSmsProvider()
  }
  return new DevelopmentSmsProvider()
}

export const smsProvider: SmsProvider = createSmsProvider(env.APP_ENV, env.OTP_DELIVERY_MODE)

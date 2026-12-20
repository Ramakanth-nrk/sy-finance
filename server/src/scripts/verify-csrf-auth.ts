import assert from 'node:assert/strict'
import http from 'node:http'
import bcrypt from 'bcryptjs'
import { Role } from '@prisma/client'
import app from '../app'
import { prisma } from '../config/db'
import { env } from '../config/env'

function parseCookies(setCookieHeaders: string[] | undefined): Record<string, string> {
  const jar: Record<string, string> = {}
  if (!setCookieHeaders) return jar
  for (const header of setCookieHeaders) {
    const [pair] = header.split(';')
    const eqIndex = pair.indexOf('=')
    if (eqIndex > 0) {
      const name = pair.slice(0, eqIndex).trim()
      const value = pair.slice(eqIndex + 1).trim()
      if (value) jar[name] = value
      else delete jar[name]
    }
  }
  return jar
}

function cookieHeader(jar: Record<string, string>): string {
  return Object.entries(jar)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ')
}

function mergeCookies(jar: Record<string, string>, setCookieHeaders: string[] | undefined) {
  const next = parseCookies(setCookieHeaders)
  Object.assign(jar, next)
}

async function run() {
  const server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address() as { port: number }
  const baseUrl = `http://127.0.0.1:${address.port}${env.API_PREFIX}`
  const testOrigin = env.ALLOWED_ORIGINS[0]

  const suffix = Date.now()
  const adminEmail = `csrf-admin-${suffix}@syfinancial.local`
  const adminMobile = `99770${String(suffix).slice(-5)}`
  const adminPassword = `CsrfPass!${suffix}`
  const custMobile = `99660${String(suffix).slice(-5)}`
  const createdUserIds: string[] = []

  try {
    const passwordHash = await bcrypt.hash(adminPassword, 10)
    const admin = await prisma.user.create({
      data: {
        fullName: 'CSRF Test Admin',
        email: adminEmail,
        mobile: adminMobile,
        passwordHash,
        role: Role.SUPER_ADMIN,
        isActive: true,
      },
    })
    createdUserIds.push(admin.id)

    // 1. Initial GET /api/v1/auth/csrf request
    const csrfRes = await fetch(`${baseUrl}/auth/csrf`, {
      method: 'GET',
      headers: { Origin: testOrigin },
    })
    assert.equal(csrfRes.status, 200, 'GET /auth/csrf must return 200')
    const csrfSetCookies = csrfRes.headers.getSetCookie()
    const staffJar = parseCookies(csrfSetCookies)
    assert(staffJar.sy_csrf_token, 'GET /auth/csrf must set sy_csrf_token cookie')
    if (env.NODE_ENV === 'production') {
      const csrfCookieLine = csrfSetCookies.find((c) => c.startsWith('sy_csrf_token=')) ?? ''
      assert(csrfCookieLine.toLowerCase().includes('samesite=none'), 'Production CSRF cookie must use SameSite=None')
      assert(csrfCookieLine.toLowerCase().includes('secure'), 'Production CSRF cookie must use Secure')
    }
    const csrfJson = (await csrfRes.json()) as { success: boolean; csrfToken: string }
    assert.equal(csrfJson.success, true)
    assert.equal(csrfJson.csrfToken, staffJar.sy_csrf_token)

    // 2. Successful staff login with valid CSRF token
    const loginRes = await fetch(`${baseUrl}/auth/staff/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: testOrigin,
        Cookie: cookieHeader(staffJar),
        'X-CSRF-Token': csrfJson.csrfToken,
      },
      body: JSON.stringify({ email: adminEmail, password: adminPassword }),
    })
    assert.equal(loginRes.status, 200, 'Staff login with valid CSRF token must succeed')
    mergeCookies(staffJar, loginRes.headers.getSetCookie())
    const loginJson = (await loginRes.json()) as { csrfToken: string; user: { role: string } }
    assert.equal(loginJson.user.role, 'SUPER_ADMIN')
    assert(loginJson.csrfToken)

    // 3. Rejection when CSRF token header is missing (authenticated session)
    const missingCsrfRes = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {
        Origin: testOrigin,
        Cookie: cookieHeader(staffJar),
      },
    })
    assert.equal(missingCsrfRes.status, 403, 'Missing X-CSRF-Token header must be rejected with 403')

    // 4. Rejection when CSRF token header is invalid/mismatched
    const invalidCsrfRes = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {
        Origin: testOrigin,
        Cookie: cookieHeader(staffJar),
        'X-CSRF-Token': 'invalid-csrf-token-value',
      },
    })
    assert.equal(invalidCsrfRes.status, 403, 'Mismatched X-CSRF-Token header must be rejected with 403')

    // 6. Token refresh and logout with valid CSRF token
    const refreshRes = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {
        Origin: testOrigin,
        Cookie: cookieHeader(staffJar),
        'X-CSRF-Token': loginJson.csrfToken,
      },
    })
    assert.equal(refreshRes.status, 200, 'Token refresh with valid CSRF token must succeed')
    mergeCookies(staffJar, refreshRes.headers.getSetCookie())
    const refreshJson = (await refreshRes.json()) as { csrfToken: string }

    const logoutRes = await fetch(`${baseUrl}/auth/logout`, {
      method: 'POST',
      headers: {
        Origin: testOrigin,
        Cookie: cookieHeader(staffJar),
        'X-CSRF-Token': refreshJson.csrfToken,
      },
    })
    assert.equal(logoutRes.status, 200, 'Logout with valid CSRF token must succeed')

    // 5. Customer OTP registration and login with CSRF
    const custCsrfRes = await fetch(`${baseUrl}/auth/csrf`, {
      method: 'GET',
      headers: { Origin: testOrigin },
    })
    assert.equal(custCsrfRes.status, 200)
    const custJar = parseCookies(custCsrfRes.headers.getSetCookie())
    const custCsrfJson = (await custCsrfRes.json()) as { csrfToken: string }

    const otpReqRes = await fetch(`${baseUrl}/auth/customer/otp/request`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: testOrigin,
        Cookie: cookieHeader(custJar),
        'X-CSRF-Token': custCsrfJson.csrfToken,
      },
      body: JSON.stringify({ mobile: custMobile }),
    })
    assert.equal(otpReqRes.status, 200, 'Customer OTP request must succeed in test mode')
    const otpReqJson = (await otpReqRes.json()) as { testOtp?: string }
    assert.equal(otpReqJson.testOtp, '123456')

    const otpVerifyRes = await fetch(`${baseUrl}/auth/customer/otp/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: testOrigin,
        Cookie: cookieHeader(custJar),
        'X-CSRF-Token': custCsrfJson.csrfToken,
      },
      body: JSON.stringify({ mobile: custMobile, otp: '123456', fullName: 'CSRF Test Customer' }),
    })
    assert.equal(otpVerifyRes.status, 200, 'Customer OTP registration must succeed')
    mergeCookies(custJar, otpVerifyRes.headers.getSetCookie())
    const custVerifyJson = (await otpVerifyRes.json()) as { csrfToken: string; user: { id: string } }
    createdUserIds.push(custVerifyJson.user.id)

    // Existing customer login with CSRF
    await prisma.otpVerification.deleteMany({ where: { mobile: custMobile } })
    const custLoginOtpRes = await fetch(`${baseUrl}/auth/customer/otp/request`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: testOrigin,
        Cookie: cookieHeader(custJar),
        'X-CSRF-Token': custVerifyJson.csrfToken,
      },
      body: JSON.stringify({ mobile: custMobile }),
    })
    assert.equal(custLoginOtpRes.status, 200)

    const custLoginVerifyRes = await fetch(`${baseUrl}/auth/customer/otp/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: testOrigin,
        Cookie: cookieHeader(custJar),
        'X-CSRF-Token': custVerifyJson.csrfToken,
      },
      body: JSON.stringify({ mobile: custMobile, otp: '123456' }),
    })
    assert.equal(custLoginVerifyRes.status, 200, 'Existing customer login with CSRF must succeed')

    console.log('ALL CSRF & AUTH PRODUCTION CHECKS PASSED')
  } finally {
    if (createdUserIds.length > 0) {
      await prisma.auditLog.deleteMany({ where: { actorId: { in: createdUserIds } } }).catch(() => undefined)
      await prisma.refreshToken.deleteMany({ where: { userId: { in: createdUserIds } } }).catch(() => undefined)
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } }).catch(() => undefined)
    }
    await prisma.otpVerification.deleteMany({ where: { mobile: custMobile } }).catch(() => undefined)
    await prisma.$disconnect()
    server.close()
  }
}

run().catch((err) => {
  console.error('CSRF & AUTH CHECKS FAILED:', err)
  process.exit(1)
})

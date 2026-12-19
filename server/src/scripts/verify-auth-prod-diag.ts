import assert from 'node:assert/strict'
import http from 'node:http'
import bcrypt from 'bcryptjs'
import { Role } from '@prisma/client'
import app from '../app'
import { prisma } from '../config/db'
import { env } from '../config/env'
import { getCookieConfig } from '../utils/cookies'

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

async function run() {
  const server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address() as { port: number }
  const baseUrl = `http://127.0.0.1:${address.port}${env.API_PREFIX}`

  const suffix = Date.now()
  const diagEmail = `diag-admin-${suffix}@syfinancial.local`
  const diagMobile = `99880${String(suffix).slice(-5)}`
  const diagPassword = `DiagPass!${suffix}`
  let createdUserId: string | null = null

  try {
    // 1. Verify required core tables exist
    const [userCount, categoryCount, creditServiceCount] = await Promise.all([
      prisma.user.count(),
      prisma.serviceCategory.count(),
      prisma.creditHealthService.count(),
    ])
    assert(userCount >= 0 && categoryCount >= 0 && creditServiceCount >= 0)

    // 2. Verify Super Admin record exists and is active (without logging secrets)
    const superAdmin = await prisma.user.findFirst({
      where: { role: Role.SUPER_ADMIN },
      select: { id: true, role: true, isActive: true, passwordHash: true, email: true },
    })
    assert(superAdmin, 'At least one SUPER_ADMIN user must exist')
    assert.equal(superAdmin.isActive, true, 'SUPER_ADMIN account must be active')
    assert(Boolean(superAdmin.passwordHash), 'SUPER_ADMIN passwordHash must be present')

    // 3. Verify cookie configuration helper
    const cookieCfg = getCookieConfig()
    if (env.NODE_ENV === 'production') {
      assert.equal(cookieCfg.sameSite, 'none')
      assert.equal(cookieCfg.secure, true)
    } else {
      assert.equal(cookieCfg.sameSite, 'lax')
    }

    // 4. Verify CORS preflight (OPTIONS) for configured origin
    const testOrigin = env.ALLOWED_ORIGINS[0]
    const preflightRes = await fetch(`${baseUrl}/auth/staff/login`, {
      method: 'OPTIONS',
      headers: {
        Origin: testOrigin,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'Content-Type, X-CSRF-Token',
      },
    })
    assert.equal(preflightRes.status, 204, 'CORS preflight must return 204')
    assert.equal(preflightRes.headers.get('access-control-allow-origin'), testOrigin)
    assert.equal(preflightRes.headers.get('access-control-allow-credentials'), 'true')

    // 5. Create temporary diagnostic SUPER_ADMIN to test full bcrypt + JWT + cookies + refresh + CSRF
    const passwordHash = await bcrypt.hash(diagPassword, 10)
    const diagUser = await prisma.user.create({
      data: {
        fullName: 'Diagnostic Super Admin',
        email: diagEmail,
        mobile: diagMobile,
        passwordHash,
        role: Role.SUPER_ADMIN,
        isActive: true,
      },
    })
    createdUserId = diagUser.id

    const loginRes = await fetch(`${baseUrl}/auth/staff/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: testOrigin,
      },
      body: JSON.stringify({ email: diagEmail, password: diagPassword }),
    })
    assert.equal(loginRes.status, 200, 'Staff login diagnostic must return 200')
    const setCookies = loginRes.headers.getSetCookie()
    const jar = parseCookies(setCookies)
    assert(jar.sy_access_token, 'sy_access_token cookie must be set')
    assert(jar.sy_refresh_token, 'sy_refresh_token cookie must be set')
    assert(jar.sy_csrf_token, 'sy_csrf_token cookie must be set')

    const loginBody = (await loginRes.json()) as {
      success: boolean
      csrfToken?: string
      user: { role: string }
    }
    assert.equal(loginBody.success, true)
    assert.equal(loginBody.user.role, 'SUPER_ADMIN')
    assert(Boolean(loginBody.csrfToken), 'csrfToken must be returned for cross-site clients')

    // 6. Verify /auth/me with access cookie
    const meRes = await fetch(`${baseUrl}/auth/me`, {
      headers: {
        Cookie: cookieHeader(jar),
        Origin: testOrigin,
      },
    })
    assert.equal(meRes.status, 200, '/auth/me must succeed with access cookie')

    // 7. Verify /auth/refresh with refresh cookie + X-CSRF-Token header
    const refreshRes = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader(jar),
        Origin: testOrigin,
        'X-CSRF-Token': loginBody.csrfToken!,
      },
    })
    assert.equal(refreshRes.status, 200, '/auth/refresh must succeed with CSRF token')

    console.log('AUTH PRODUCTION DIAGNOSTIC PASSED', {
      env: env.NODE_ENV,
      allowedOriginsCount: env.ALLOWED_ORIGINS.length,
      cookieSameSite: cookieCfg.sameSite,
      cookieSecure: cookieCfg.secure,
      superAdminActive: superAdmin.isActive,
    })
  } finally {
    if (createdUserId) {
      await prisma.auditLog.deleteMany({ where: { actorId: createdUserId } }).catch(() => undefined)
      await prisma.refreshToken.deleteMany({ where: { userId: createdUserId } }).catch(() => undefined)
      await prisma.user.delete({ where: { id: createdUserId } }).catch(() => undefined)
    }
    await prisma.$disconnect()
    server.close()
  }
}

run().catch((err) => {
  console.error('AUTH PRODUCTION DIAGNOSTIC FAILED:', err)
  process.exit(1)
})

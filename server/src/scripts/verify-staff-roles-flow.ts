import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import type { Server } from 'node:http'
import bcrypt from 'bcryptjs'
import { Role } from '@prisma/client'
import app from '../app'
import { prisma } from '../config/db'
import { env } from '../config/env'

class CookieJar {
  private cookies = new Map<string, string>()

  capture(res: Response) {
    const setCookies =
      typeof res.headers.getSetCookie === 'function'
        ? res.headers.getSetCookie()
        : []

    for (const raw of setCookies) {
      const firstPart = raw.split(';')[0] ?? ''
      const eqIdx = firstPart.indexOf('=')
      if (eqIdx <= 0) continue
      const name = firstPart.slice(0, eqIdx).trim()
      const value = firstPart.slice(eqIdx + 1).trim()
      if (!value) {
        this.cookies.delete(name)
      } else {
        this.cookies.set(name, value)
      }
    }
    return setCookies
  }

  delete(name: string) {
    this.cookies.delete(name)
  }

  header(): string {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ')
  }

  get(name: string): string | undefined {
    return this.cookies.get(name)
  }
}

async function main() {
  let server: Server | null = null
  const testEmail = `test-advisor-${Date.now()}@example.com`
  const inactiveEmail = `test-inactive-advisor-${Date.now()}@example.com`
  const testPassword = `TestAdv#${crypto.randomBytes(6).toString('hex')}`
  const createdUserIds: string[] = []

  try {
    await prisma.$connect()

    const superAdminEmail = process.env.SUPER_ADMIN_EMAIL || 'your-admin-email@example.com'
    const superAdminPassword = process.env.SUPER_ADMIN_PASSWORD
    assert.ok(superAdminPassword, 'SUPER_ADMIN_PASSWORD must be set in root .env for verification')

    const activeService = await prisma.service.findFirst({
      where: { isActive: true },
      select: { id: true, name: true },
    })
    assert.ok(activeService, 'At least one active service is required in the database')

    const passwordHash = await bcrypt.hash(testPassword, 10)
    const testAdvisor = await prisma.user.create({
      data: {
        fullName: 'Test Advisor Flow',
        email: testEmail,
        mobile: `9${Math.floor(100000000 + Math.random() * 899999999)}`,
        passwordHash,
        role: Role.ADVISOR,
        isActive: true,
        advisorProfile: {
          create: {
            employeeCode: `TST-${Date.now().toString().slice(-6)}`,
            isAvailable: true,
            servicePermissions: {
              create: [{ serviceId: activeService.id }],
            },
          },
        },
      },
      include: { advisorProfile: true },
    })
    createdUserIds.push(testAdvisor.id)

    const inactiveAdvisor = await prisma.user.create({
      data: {
        fullName: 'Inactive Advisor Flow',
        email: inactiveEmail,
        mobile: `9${Math.floor(100000000 + Math.random() * 899999999)}`,
        passwordHash,
        role: Role.ADVISOR,
        isActive: false,
        advisorProfile: {
          create: {
            isAvailable: false,
          },
        },
      },
    })
    createdUserIds.push(inactiveAdvisor.id)

    server = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s))
    })
    const address = server.address()
    assert.ok(address && typeof address !== 'string', 'Failed to bind test server')
    const baseUrl = `http://127.0.0.1:${address.port}${env.API_PREFIX}`
    const vercelOrigin = 'https://sy-finance-self.vercel.app'

    // 1. SUPER_ADMIN flow
    const adminJar = new CookieJar()
    const adminCsrfRes = await fetch(`${baseUrl}/auth/csrf`, {
      method: 'GET',
      headers: { Origin: vercelOrigin },
    })
    assert.equal(adminCsrfRes.status, 200)
    adminJar.capture(adminCsrfRes)
    const adminCsrfData = (await adminCsrfRes.json()) as { csrfToken: string }

    const adminLoginRes = await fetch(`${baseUrl}/auth/staff/login`, {
      method: 'POST',
      headers: {
        Origin: vercelOrigin,
        'Content-Type': 'application/json',
        Cookie: adminJar.header(),
        'X-CSRF-Token': adminCsrfData.csrfToken,
      },
      body: JSON.stringify({ email: superAdminEmail, password: superAdminPassword }),
    })
    assert.equal(adminLoginRes.status, 200, 'Super Admin login should succeed')
    adminJar.capture(adminLoginRes)
    const adminLoginData = (await adminLoginRes.json()) as {
      csrfToken: string
      user: { id: string; role: string; isActive: boolean }
    }
    assert.equal(adminLoginData.user.role, 'SUPER_ADMIN')
    assert.equal(adminLoginData.user.isActive, true)

    const adminMeRes = await fetch(`${baseUrl}/auth/me`, {
      method: 'GET',
      headers: { Origin: vercelOrigin, Cookie: adminJar.header() },
    })
    assert.equal(adminMeRes.status, 200, 'Super Admin /auth/me should succeed')
    const adminMeData = (await adminMeRes.json()) as { user: { role: string } }
    assert.equal(adminMeData.user.role, 'SUPER_ADMIN')

    for (const path of ['/admin/dashboard', '/admin/applications', '/admin/advisors', '/admin/services']) {
      const r = await fetch(`${baseUrl}${path}`, {
        method: 'GET',
        headers: { Origin: vercelOrigin, Cookie: adminJar.header() },
      })
      assert.equal(r.status, 200, `Super Admin ${path} should return 200`)
    }

    const adminForbiddenAdvisor = await fetch(`${baseUrl}/advisor/dashboard`, {
      method: 'GET',
      headers: { Origin: vercelOrigin, Cookie: adminJar.header() },
    })
    assert.equal(adminForbiddenAdvisor.status, 403, 'Super Admin should be 403 on advisor dashboard')

    const adminRefreshRes = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {
        Origin: vercelOrigin,
        Cookie: adminJar.header(),
        'X-CSRF-Token': adminLoginData.csrfToken,
      },
    })
    assert.equal(adminRefreshRes.status, 200, 'Super Admin refresh should succeed')
    adminJar.capture(adminRefreshRes)
    const adminRefreshData = (await adminRefreshRes.json()) as { csrfToken: string }

    const adminLogoutRes = await fetch(`${baseUrl}/auth/logout`, {
      method: 'POST',
      headers: {
        Origin: vercelOrigin,
        Cookie: adminJar.header(),
        'X-CSRF-Token': adminRefreshData.csrfToken,
      },
    })
    assert.equal(adminLogoutRes.status, 200, 'Super Admin logout should succeed')
    console.log('PASS: SUPER_ADMIN login, /auth/me, admin routes, refresh, and logout')

    // 2. ADVISOR flow
    const advJar = new CookieJar()
    const advCsrfRes = await fetch(`${baseUrl}/auth/csrf`, {
      method: 'GET',
      headers: { Origin: vercelOrigin },
    })
    assert.equal(advCsrfRes.status, 200)
    advJar.capture(advCsrfRes)
    const advCsrfData = (await advCsrfRes.json()) as { csrfToken: string }

    const advLoginRes = await fetch(`${baseUrl}/auth/staff/login`, {
      method: 'POST',
      headers: {
        Origin: vercelOrigin,
        'Content-Type': 'application/json',
        Cookie: advJar.header(),
        'X-CSRF-Token': advCsrfData.csrfToken,
      },
      body: JSON.stringify({ email: testEmail, password: testPassword }),
    })
    assert.equal(advLoginRes.status, 200, 'Advisor login should succeed')
    advJar.capture(advLoginRes)
    const advLoginData = (await advLoginRes.json()) as {
      csrfToken: string
      user: { id: string; role: string; isActive: boolean; advisorProfile: { id: string } | null }
    }
    assert.equal(advLoginData.user.id, testAdvisor.id)
    assert.equal(advLoginData.user.role, 'ADVISOR')
    assert.equal(advLoginData.user.isActive, true)
    assert.ok(advLoginData.user.advisorProfile?.id, 'Advisor profile must be returned')

    const advMeRes = await fetch(`${baseUrl}/auth/me`, {
      method: 'GET',
      headers: { Origin: vercelOrigin, Cookie: advJar.header() },
    })
    assert.equal(advMeRes.status, 200, 'Advisor /auth/me should succeed')
    const advMeData = (await advMeRes.json()) as { user: { role: string } }
    assert.equal(advMeData.user.role, 'ADVISOR')

    const advDashRes = await fetch(`${baseUrl}/advisor/dashboard`, {
      method: 'GET',
      headers: { Origin: vercelOrigin, Cookie: advJar.header() },
    })
    assert.equal(advDashRes.status, 200, 'Advisor dashboard should return 200')
    const advDashData = (await advDashRes.json()) as {
      permittedServices: Array<{ id: string; name: string }>
    }
    assert.ok(
      advDashData.permittedServices.some((s) => s.id === activeService.id),
      'Advisor permittedServices should include assigned service permission',
    )

    for (const path of ['/advisor/applications', '/advisor/follow-ups', '/advisor/notifications', '/advisor/profile']) {
      const r = await fetch(`${baseUrl}${path}`, {
        method: 'GET',
        headers: { Origin: vercelOrigin, Cookie: advJar.header() },
      })
      assert.equal(r.status, 200, `Advisor ${path} should return 200`)
    }

    const advForbiddenAdmin = await fetch(`${baseUrl}/admin/dashboard`, {
      method: 'GET',
      headers: { Origin: vercelOrigin, Cookie: advJar.header() },
    })
    assert.equal(advForbiddenAdmin.status, 403, 'Advisor should be 403 on admin dashboard')

    // Simulate expired/missing access token while refresh token remains valid
    advJar.delete('sy_access_token')
    const expiredMeRes = await fetch(`${baseUrl}/auth/me`, {
      method: 'GET',
      headers: { Origin: vercelOrigin, Cookie: advJar.header() },
    })
    assert.equal(expiredMeRes.status, 401, 'Missing/expired access token should return 401 on /auth/me')

    const advRefreshRes = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {
        Origin: vercelOrigin,
        Cookie: advJar.header(),
        'X-CSRF-Token': advLoginData.csrfToken,
      },
    })
    assert.equal(advRefreshRes.status, 200, 'Advisor refresh should succeed')
    advJar.capture(advRefreshRes)
    const advRefreshData = (await advRefreshRes.json()) as {
      csrfToken: string
      user: { role: string }
    }
    assert.equal(advRefreshData.user.role, 'ADVISOR')

    const advMeAfterRefresh = await fetch(`${baseUrl}/auth/me`, {
      method: 'GET',
      headers: { Origin: vercelOrigin, Cookie: advJar.header() },
    })
    assert.equal(advMeAfterRefresh.status, 200, 'Advisor /auth/me after refresh should succeed')

    const advLogoutRes = await fetch(`${baseUrl}/auth/logout`, {
      method: 'POST',
      headers: {
        Origin: vercelOrigin,
        Cookie: advJar.header(),
        'X-CSRF-Token': advRefreshData.csrfToken,
      },
    })
    assert.equal(advLogoutRes.status, 200, 'Advisor logout should succeed')
    advJar.capture(advLogoutRes)

    const advMeAfterLogout = await fetch(`${baseUrl}/auth/me`, {
      method: 'GET',
      headers: { Origin: vercelOrigin, Cookie: advJar.header() },
    })
    assert.equal(advMeAfterLogout.status, 401, 'Advisor /auth/me after logout should return 401')
    console.log('PASS: ADVISOR login, /auth/me, advisor routes, service permissions, refresh, and logout')

    // 3. Negative cases: invalid password & inactive advisor
    const negJar = new CookieJar()
    const negCsrfRes = await fetch(`${baseUrl}/auth/csrf`, {
      method: 'GET',
      headers: { Origin: vercelOrigin },
    })
    negJar.capture(negCsrfRes)
    const negCsrfData = (await negCsrfRes.json()) as { csrfToken: string }

    const badPassRes = await fetch(`${baseUrl}/auth/staff/login`, {
      method: 'POST',
      headers: {
        Origin: vercelOrigin,
        'Content-Type': 'application/json',
        Cookie: negJar.header(),
        'X-CSRF-Token': negCsrfData.csrfToken,
      },
      body: JSON.stringify({ email: testEmail, password: 'WrongPassword123!' }),
    })
    assert.equal(badPassRes.status, 401, 'Invalid credentials should return 401')

    const inactiveRes = await fetch(`${baseUrl}/auth/staff/login`, {
      method: 'POST',
      headers: {
        Origin: vercelOrigin,
        'Content-Type': 'application/json',
        Cookie: negJar.header(),
        'X-CSRF-Token': negCsrfData.csrfToken,
      },
      body: JSON.stringify({ email: inactiveEmail, password: testPassword }),
    })
    assert.equal(inactiveRes.status, 403, 'Inactive advisor should return 403')
    console.log('PASS: Invalid credentials (401) and inactive advisor (403) rejected')

    console.log('ALL STAFF ROLES PRODUCTION FLOW CHECKS PASSED')
  } finally {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()))
    }
    if (createdUserIds.length > 0) {
      await prisma.auditLog.deleteMany({ where: { actorId: { in: createdUserIds } } })
      await prisma.refreshToken.deleteMany({ where: { userId: { in: createdUserIds } } })
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } })
    }
    await prisma.$disconnect()
  }
}

main().catch((err) => {
  console.error('Staff roles flow verification failed:', err)
  process.exit(1)
})

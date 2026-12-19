import assert from 'node:assert/strict'
import http from 'node:http'
import bcrypt from 'bcryptjs'
import cookieParser from 'cookie-parser'
import express from 'express'
import { ApplicationStatus, Role } from '@prisma/client'
import app from '../app'
import { prisma } from '../config/db'
import { authenticate } from '../middlewares/auth.middleware'
import { errorHandler } from '../middlewares/error.middleware'
import {
  requireAdvisorServicePermission,
  requireRole,
  verifyAdvisorScope,
  verifyCustomerOwnership,
} from '../middlewares/rbac.middleware'
import { createSmsProvider } from '../services/sms.service'
import { generateNumericOtp, hashToken } from '../utils/crypto'

function parseCookies(setCookieHeaders: string[] | undefined): Record<string, string> {
  const jar: Record<string, string> = {}
  if (!setCookieHeaders) return jar
  for (const header of setCookieHeaders) {
    const [pair] = header.split(';')
    const eqIndex = pair.indexOf('=')
    if (eqIndex > 0) {
      const name = pair.slice(0, eqIndex).trim()
      const value = pair.slice(eqIndex + 1).trim()
      if (value) {
        jar[name] = value
      } else {
        delete jar[name]
      }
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
  // Mount temporary RBAC test routes before app's 404 handler
  const testApp = express()
  testApp.use(cookieParser())
  testApp.get('/api/v1/_test/admin-only', authenticate, requireRole(Role.SUPER_ADMIN), (_req, res) => {
    res.json({ success: true })
  })
  testApp.get(
    '/api/v1/_test/customer/:customerId',
    authenticate,
    verifyCustomerOwnership((req) => String(req.params.customerId)),
    (_req, res) => res.json({ success: true }),
  )
  testApp.get(
    '/api/v1/_test/advisor/app/:applicationId',
    authenticate,
    verifyAdvisorScope((req) => String(req.params.applicationId)),
    (_req, res) => res.json({ success: true }),
  )
  testApp.get(
    '/api/v1/_test/advisor/service/:serviceId',
    authenticate,
    requireAdvisorServicePermission((req) => String(req.params.serviceId)),
    (_req, res) => res.json({ success: true }),
  )
  testApp.use(app)
  testApp.use(errorHandler)

  const server = http.createServer(testApp)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address() as { port: number }
  const baseUrl = `http://127.0.0.1:${address.port}/api/v1`

  const testSuffix = Date.now()
  const adminEmail = `verify-admin-${testSuffix}@syfinancial.local`
  const advisorEmail = `verify-advisor-${testSuffix}@syfinancial.local`
  const adminMobile = `90000${String(testSuffix).slice(-5)}`
  const advisorMobile = `91000${String(testSuffix).slice(-5)}`
  const customerMobile = `92000${String(testSuffix).slice(-5)}`
  const customer2Mobile = `93000${String(testSuffix).slice(-5)}`
  const testPassword = 'Verify@Password123!'

  const createdUserIds: string[] = []
  let createdAppId: string | null = null

  try {
    const passwordHash = await bcrypt.hash(testPassword, 10)
    const service = await prisma.service.findFirst({ orderBy: { displayOrder: 'asc' } })
    const otherService = await prisma.service.findFirst({
      where: { id: { not: service?.id } },
    })
    assert(service && otherService, 'Seeded services must exist')

    const adminUser = await prisma.user.create({
      data: {
        fullName: 'Verify Admin',
        email: adminEmail,
        mobile: adminMobile,
        passwordHash,
        role: Role.SUPER_ADMIN,
        isActive: true,
      },
    })
    createdUserIds.push(adminUser.id)

    const advisorUser = await prisma.user.create({
      data: {
        fullName: 'Verify Advisor',
        email: advisorEmail,
        mobile: advisorMobile,
        passwordHash,
        role: Role.ADVISOR,
        isActive: true,
        advisorProfile: {
          create: {
            employeeCode: `EMP-${testSuffix}`,
            servicePermissions: {
              create: { serviceId: service.id },
            },
          },
        },
      },
      include: { advisorProfile: true },
    })
    createdUserIds.push(advisorUser.id)

    const customer2User = await prisma.user.create({
      data: {
        fullName: 'Other Customer',
        mobile: customer2Mobile,
        role: Role.CUSTOMER,
        isActive: true,
        customerProfile: { create: {} },
      },
      include: { customerProfile: true },
    })
    createdUserIds.push(customer2User.id)

    // 1. Health check
    const healthRes = await fetch(`${baseUrl}/health`)
    assert.equal(healthRes.status, 200)
    const healthJson = (await healthRes.json()) as { success: boolean; database: string }
    assert.equal(healthJson.success, true)
    assert.equal(healthJson.database, 'connected')
    console.log('✓ Health endpoint verified')

    // 2. Super Admin login & invalid password rejection
    const badLoginRes = await fetch(`${baseUrl}/auth/staff/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: 'WrongPassword!' }),
    })
    assert.equal(badLoginRes.status, 401)

    const adminLoginRes = await fetch(`${baseUrl}/auth/staff/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: testPassword }),
    })
    assert.equal(adminLoginRes.status, 200)
    const adminCookies = parseCookies(adminLoginRes.headers.getSetCookie())
    assert(adminCookies.sy_access_token && adminCookies.sy_refresh_token && adminCookies.sy_csrf_token)
    console.log('✓ Super Admin login & invalid password rejection verified')

    // 3. Customer OTP request, cooldown, invalid attempts, expiry, and verification
    const otpReqRes = await fetch(`${baseUrl}/auth/customer/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: customerMobile }),
    })
    assert.equal(otpReqRes.status, 200)
    const otpReqJson = (await otpReqRes.json()) as {
      success: boolean
      developmentOtp?: string
    }
    assert(
      typeof otpReqJson.developmentOtp === 'string' && /^\d{6}$/.test(otpReqJson.developmentOtp),
      'developmentOtp must be a 6-digit code in APP_ENV=development',
    )

    // Staging OTP endpoint must return 404 in development
    const stagingBlockedInDev = await fetch(`${baseUrl}/auth/staging/otp/${customerMobile}`)
    assert.equal(stagingBlockedInDev.status, 404)

    // Production SMS provider must fail explicitly when unconfigured
    const prodSms = createSmsProvider('production')
    await assert.rejects(() => prodSms.sendOtp(customerMobile, '999999', 5))

    const cooldownRes = await fetch(`${baseUrl}/auth/customer/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: customerMobile }),
    })
    assert.equal(cooldownRes.status, 429)

    // Insert a known OTP hash to test wrong attempts & valid verification
    const knownOtp = generateNumericOtp(6)
    await prisma.otpVerification.updateMany({
      where: { mobile: customerMobile, verifiedAt: null },
      data: { otpHash: hashToken(knownOtp) },
    })

    const wrongOtpRes = await fetch(`${baseUrl}/auth/customer/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: customerMobile, otp: '000000' }),
    })
    assert.equal(wrongOtpRes.status, 400)

    const verifyOtpRes = await fetch(`${baseUrl}/auth/customer/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: customerMobile, otp: knownOtp, fullName: 'Test Customer' }),
    })
    assert.equal(verifyOtpRes.status, 200)
    const verifyJson = (await verifyOtpRes.json()) as {
      user: { id: string; customerProfile: { id: string } }
    }
    createdUserIds.push(verifyJson.user.id)
    const customerCookies = parseCookies(verifyOtpRes.headers.getSetCookie())
    assert(customerCookies.sy_access_token && customerCookies.sy_refresh_token && customerCookies.sy_csrf_token)

    // Test expired OTP rejection
    await prisma.otpVerification.create({
      data: {
        mobile: customerMobile,
        otpHash: hashToken('123456'),
        expiresAt: new Date(Date.now() - 60_000),
      },
    })
    const expiredRes = await fetch(`${baseUrl}/auth/customer/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: customerMobile, otp: '123456' }),
    })
    assert.equal(expiredRes.status, 400)
    console.log('✓ Customer OTP request, cooldown, attempt tracking, expiry & verification verified')

    // 4. CSRF check, Refresh token rotation & reuse detection
    const csrfFailRes = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: cookieHeader(customerCookies) },
    })
    assert.equal(csrfFailRes.status, 403)

    const oldRefreshToken = customerCookies.sy_refresh_token
    const refreshRes = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader(customerCookies),
        'X-CSRF-Token': customerCookies.sy_csrf_token,
      },
    })
    assert.equal(refreshRes.status, 200)
    const rotatedCookies = parseCookies(refreshRes.headers.getSetCookie())
    assert.notEqual(rotatedCookies.sy_refresh_token, oldRefreshToken)

    // Reuse of old refresh token must fail with 401
    const reuseRes = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader({ ...rotatedCookies, sy_refresh_token: oldRefreshToken }),
        'X-CSRF-Token': rotatedCookies.sy_csrf_token,
      },
    })
    assert.equal(reuseRes.status, 401)
    console.log('✓ CSRF protection, refresh token rotation & reuse detection verified')

    // 5. /auth/me & Logout
    const meRes = await fetch(`${baseUrl}/auth/me`, {
      headers: { Cookie: cookieHeader(adminCookies) },
    })
    assert.equal(meRes.status, 200)

    const logoutRes = await fetch(`${baseUrl}/auth/logout`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader(adminCookies),
        'X-CSRF-Token': adminCookies.sy_csrf_token,
      },
    })
    assert.equal(logoutRes.status, 200)
    console.log('✓ /auth/me and logout verified')

    // 6. RBAC checks: role, customer ownership, advisor scope, advisor service permission
    const customerAdminRouteRes = await fetch(`${baseUrl}/_test/admin-only`, {
      headers: { Cookie: cookieHeader(customerCookies) },
    })
    assert.equal(customerAdminRouteRes.status, 403)

    const ownCustomerRes = await fetch(
      `${baseUrl}/_test/customer/${verifyJson.user.customerProfile.id}`,
      { headers: { Cookie: cookieHeader(customerCookies) } },
    )
    assert.equal(ownCustomerRes.status, 200)

    const otherCustomerRes = await fetch(
      `${baseUrl}/_test/customer/${customer2User.customerProfile!.id}`,
      { headers: { Cookie: cookieHeader(customerCookies) } },
    )
    assert.equal(otherCustomerRes.status, 403)

    // Create an application assigned to advisorUser
    const appRecord = await prisma.application.create({
      data: {
        referenceId: `SY-VERIFY-${testSuffix}`,
        customerId: verifyJson.user.customerProfile.id,
        serviceId: service.id,
        submittedFormData: { city: 'Mumbai' },
        currentStatus: ApplicationStatus.NEW,
        checklistSnapshot: [],
        assignments: {
          create: {
            advisorId: advisorUser.id,
            assignedById: adminUser.id,
            isActive: true,
          },
        },
      },
    })
    createdAppId = appRecord.id

    const advisorLoginRes = await fetch(`${baseUrl}/auth/staff/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: advisorEmail, password: testPassword }),
    })
    assert.equal(advisorLoginRes.status, 200)
    const advisorCookies = parseCookies(advisorLoginRes.headers.getSetCookie())

    const assignedAppRes = await fetch(`${baseUrl}/_test/advisor/app/${appRecord.id}`, {
      headers: { Cookie: cookieHeader(advisorCookies) },
    })
    assert.equal(assignedAppRes.status, 200)

    const unassignedAppRes = await fetch(
      `${baseUrl}/_test/advisor/app/00000000-0000-0000-0000-000000000000`,
      { headers: { Cookie: cookieHeader(advisorCookies) } },
    )
    assert.equal(unassignedAppRes.status, 403)

    const permittedSvcRes = await fetch(`${baseUrl}/_test/advisor/service/${service.id}`, {
      headers: { Cookie: cookieHeader(advisorCookies) },
    })
    assert.equal(permittedSvcRes.status, 200)

    const unpermittedSvcRes = await fetch(`${baseUrl}/_test/advisor/service/${otherService.id}`, {
      headers: { Cookie: cookieHeader(advisorCookies) },
    })
    assert.equal(unpermittedSvcRes.status, 403)
    console.log('✓ RBAC (roles, customer ownership, advisor scope & service permissions) verified')
  } finally {
    // Clean up only the temporary test records
    if (createdAppId) {
      await prisma.application.deleteMany({ where: { id: createdAppId } })
    }
    await prisma.otpVerification.deleteMany({ where: { mobile: customerMobile } })
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } })
    }
    await prisma.$disconnect()
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
}

run()
  .then(() => {
    console.log('All Phase 2 verification checks passed.')
    process.exit(0)
  })
  .catch((err) => {
    console.error('Phase 2 verification failed:', err)
    process.exit(1)
  })

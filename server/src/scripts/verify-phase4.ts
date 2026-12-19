import assert from 'node:assert/strict'
import http from 'node:http'
import bcrypt from 'bcryptjs'
import { ApplicationStatus, Role } from '@prisma/client'
import app from '../app'
import { prisma } from '../config/db'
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
  const baseUrl = `http://127.0.0.1:${address.port}/api/v1`

  const suffix = Date.now()
  const adminEmail = `p4-admin-${suffix}@syfinancial.local`
  const adminMobile = `97000${String(suffix).slice(-5)}`
  const advisorEmail = `p4-advisor-${suffix}@syfinancial.local`
  const advisorMobile = `98000${String(suffix).slice(-5)}`
  const customerMobile = `99000${String(suffix).slice(-5)}`
  const password = 'Verify@Password123!'

  const userIds: string[] = []
  const appIds: string[] = []

  try {
    const passwordHash = await bcrypt.hash(password, 10)
    const services = await prisma.service.findMany({ take: 2 })
    assert(services.length === 2, 'Seeded services required')

    const adminUser = await prisma.user.create({
      data: {
        fullName: 'P4 Super Admin',
        email: adminEmail,
        mobile: adminMobile,
        passwordHash,
        role: Role.SUPER_ADMIN,
        isActive: true,
      },
    })
    userIds.push(adminUser.id)

    const customerUser = await prisma.user.create({
      data: {
        fullName: 'P4 Customer',
        mobile: customerMobile,
        role: Role.CUSTOMER,
        isActive: true,
        customerProfile: { create: {} },
      },
      include: { customerProfile: true },
    })
    userIds.push(customerUser.id)

    // 1. Staff login for SUPER_ADMIN & invalid password rejection
    const badLogin = await fetch(`${baseUrl}/auth/staff/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: 'WrongPassword!' }),
    })
    assert.equal(badLogin.status, 401)

    const adminLogin = await fetch(`${baseUrl}/auth/staff/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password }),
    })
    assert.equal(adminLogin.status, 200)
    const adminCookies = parseCookies(adminLogin.headers.getSetCookie())
    console.log('✓ Staff login & invalid password rejection verified')

    // 2. Create Advisor via Admin API (hashes password, never exposes passwordHash)
    const createAdvRes = await fetch(`${baseUrl}/admin/advisors`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(adminCookies),
        'X-CSRF-Token': adminCookies.sy_csrf_token,
      },
      body: JSON.stringify({
        fullName: 'P4 Created Advisor',
        email: advisorEmail,
        mobile: advisorMobile,
        password,
        employeeCode: `ADV-${suffix}`,
        serviceIds: [services[0].id],
      }),
    })
    assert.equal(createAdvRes.status, 201)
    const createAdvJson = (await createAdvRes.json()) as {
      advisor: { id: string; passwordHash?: string }
    }
    assert.equal(createAdvJson.advisor.passwordHash, undefined)
    userIds.push(createAdvJson.advisor.id)

    // Update advisor service permissions
    const putSvcRes = await fetch(`${baseUrl}/admin/advisors/${createAdvJson.advisor.id}/services`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(adminCookies),
        'X-CSRF-Token': adminCookies.sy_csrf_token,
      },
      body: JSON.stringify({ serviceIds: [services[0].id, services[1].id] }),
    })
    assert.equal(putSvcRes.status, 200)
    console.log('✓ Admin advisor creation & service permissions verified')

    // 3. Create 2 applications: 1 assigned to advisor, 1 unassigned
    const assignedApp = await prisma.application.create({
      data: {
        referenceId: `SY-P4A-${suffix}`,
        customerId: customerUser.customerProfile!.id,
        serviceId: services[0].id,
        submittedFormData: {},
        currentStatus: ApplicationStatus.NEW,
        checklistSnapshot: [],
        assignments: {
          create: {
            advisorId: createAdvJson.advisor.id,
            assignedById: adminUser.id,
            isActive: true,
          },
        },
      },
    })
    appIds.push(assignedApp.id)

    const unassignedApp = await prisma.application.create({
      data: {
        referenceId: `SY-P4B-${suffix}`,
        customerId: customerUser.customerProfile!.id,
        serviceId: services[1].id,
        submittedFormData: {},
        currentStatus: ApplicationStatus.CONTACT_PENDING,
        checklistSnapshot: [],
      },
    })
    appIds.push(unassignedApp.id)

    // 4. Verify Admin Dashboard, Customers, & Applications filtering
    const adminDashRes = await fetch(`${baseUrl}/admin/dashboard`, {
      headers: { Cookie: cookieHeader(adminCookies) },
    })
    assert.equal(adminDashRes.status, 200)
    const adminDashJson = (await adminDashRes.json()) as {
      stats: { totalApplications: number }
    }
    assert(adminDashJson.stats.totalApplications >= 2)

    const adminAppsRes = await fetch(
      `${baseUrl}/admin/applications?search=${encodeURIComponent(assignedApp.referenceId)}`,
      { headers: { Cookie: cookieHeader(adminCookies) } },
    )
    assert.equal(adminAppsRes.status, 200)
    const adminAppsJson = (await adminAppsRes.json()) as { applications: Array<{ id: string }> }
    assert.equal(adminAppsJson.applications.length, 1)

    const adminCustRes = await fetch(`${baseUrl}/admin/customers/${customerUser.id}`, {
      headers: { Cookie: cookieHeader(adminCookies) },
    })
    assert.equal(adminCustRes.status, 200)

    // SUPER_ADMIN blocked from /advisor/*
    const adminOnAdvisor = await fetch(`${baseUrl}/advisor/dashboard`, {
      headers: { Cookie: cookieHeader(adminCookies) },
    })
    assert.equal(adminOnAdvisor.status, 403)
    console.log('✓ Admin dashboard, applications filter, customer detail & RBAC verified')

    // 5. Advisor login, assigned-only scope, & blocked from /admin/*
    const advLogin = await fetch(`${baseUrl}/auth/staff/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: advisorEmail, password }),
    })
    assert.equal(advLogin.status, 200)
    const advCookies = parseCookies(advLogin.headers.getSetCookie())

    const advAppsRes = await fetch(`${baseUrl}/advisor/applications`, {
      headers: { Cookie: cookieHeader(advCookies) },
    })
    assert.equal(advAppsRes.status, 200)
    const advAppsJson = (await advAppsRes.json()) as { applications: Array<{ id: string }> }
    assert.equal(advAppsJson.applications.length, 1)
    assert.equal(advAppsJson.applications[0].id, assignedApp.id)

    const advOnAdmin = await fetch(`${baseUrl}/admin/customers`, {
      headers: { Cookie: cookieHeader(advCookies) },
    })
    assert.equal(advOnAdmin.status, 403)

    // Deactivate advisor & verify login is blocked
    const deactRes = await fetch(`${baseUrl}/admin/advisors/${createAdvJson.advisor.id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(adminCookies),
        'X-CSRF-Token': adminCookies.sy_csrf_token,
      },
      body: JSON.stringify({ isActive: false }),
    })
    assert.equal(deactRes.status, 200)

    const inactiveAdvLogin = await fetch(`${baseUrl}/auth/staff/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: advisorEmail, password }),
    })
    assert.equal(inactiveAdvLogin.status, 403)
    console.log('✓ Advisor assigned scope, admin block & deactivation verified')

    // 6. Customer blocked from /admin/* and /advisor/*
    await fetch(`${baseUrl}/auth/customer/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: customerMobile }),
    })
    const otpCode = generateNumericOtp(6)
    await prisma.otpVerification.updateMany({
      where: { mobile: customerMobile, verifiedAt: null },
      data: { otpHash: hashToken(otpCode) },
    })
    const custVerify = await fetch(`${baseUrl}/auth/customer/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: customerMobile, otp: otpCode }),
    })
    const custCookies = parseCookies(custVerify.headers.getSetCookie())

    const custOnAdmin = await fetch(`${baseUrl}/admin/dashboard`, {
      headers: { Cookie: cookieHeader(custCookies) },
    })
    assert.equal(custOnAdmin.status, 403)

    const custOnAdvisor = await fetch(`${baseUrl}/advisor/dashboard`, {
      headers: { Cookie: cookieHeader(custCookies) },
    })
    assert.equal(custOnAdvisor.status, 403)
    console.log('✓ Customer blocked from admin & advisor routes')
  } finally {
    if (appIds.length > 0) await prisma.application.deleteMany({ where: { id: { in: appIds } } })
    await prisma.otpVerification.deleteMany({ where: { mobile: customerMobile } })
    if (userIds.length > 0) await prisma.user.deleteMany({ where: { id: { in: userIds } } })
    await prisma.$disconnect()
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
}

run()
  .then(() => {
    console.log('All Phase 4 verification checks passed.')
    process.exit(0)
  })
  .catch((err) => {
    console.error('Phase 4 verification failed:', err)
    process.exit(1)
  })

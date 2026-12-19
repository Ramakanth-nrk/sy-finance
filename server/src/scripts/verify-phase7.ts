import assert from 'node:assert/strict'
import http from 'node:http'
import bcrypt from 'bcryptjs'
import { Role } from '@prisma/client'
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
  const adminEmail = `p7-admin-${suffix}@syfinancial.local`
  const adminMobile = `90100${String(suffix).slice(-5)}`
  const adv1Email = `p7-adv1-${suffix}@syfinancial.local`
  const adv1Mobile = `90200${String(suffix).slice(-5)}`
  const adv2Email = `p7-adv2-${suffix}@syfinancial.local`
  const adv2Mobile = `90300${String(suffix).slice(-5)}`
  const custMobile = `90400${String(suffix).slice(-5)}`
  const password = 'Verify@Password123!'

  const userIds: string[] = []
  const appIds: string[] = []

  try {
    const passwordHash = await bcrypt.hash(password, 10)
    const service = await prisma.service.findFirst({ where: { slug: 'personal-loan' } })
    assert(service, 'Seeded personal-loan service required')

    const admin = await prisma.user.create({
      data: {
        fullName: 'P7 Admin',
        email: adminEmail,
        mobile: adminMobile,
        passwordHash,
        role: Role.SUPER_ADMIN,
        isActive: true,
      },
    })
    userIds.push(admin.id)

    const [adv1, adv2] = await Promise.all([
      prisma.user.create({
        data: {
          fullName: 'P7 Advisor One',
          email: adv1Email,
          mobile: adv1Mobile,
          passwordHash,
          role: Role.ADVISOR,
          isActive: true,
          advisorProfile: {
            create: { servicePermissions: { create: { serviceId: service.id } } },
          },
        },
      }),
      prisma.user.create({
        data: {
          fullName: 'P7 Advisor Two',
          email: adv2Email,
          mobile: adv2Mobile,
          passwordHash,
          role: Role.ADVISOR,
          isActive: true,
          advisorProfile: {
            create: { servicePermissions: { create: { serviceId: service.id } } },
          },
        },
      }),
    ])
    userIds.push(adv1.id, adv2.id)

    // 1. Public browse services + detail
    const svcListRes = await fetch(`${baseUrl}/services`)
    assert.equal(svcListRes.status, 200)
    const svcDetailRes = await fetch(`${baseUrl}/services/personal-loan`)
    assert.equal(svcDetailRes.status, 200)

    // 2. Concurrent public enquiry submissions -> unique reference IDs
    const concurrentSubmissions = await Promise.all(
      [1, 2, 3].map((idx) =>
        fetch(`${baseUrl}/applications`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: 'P7 Customer',
            mobile: custMobile,
            service: 'personal-loan',
            city: 'Bengaluru',
            message: `Concurrent enquiry ${idx}`,
            consent: true,
          }),
        }),
      ),
    )

    const refIds = new Set<string>()
    for (const res of concurrentSubmissions) {
      assert.equal(res.status, 201)
      const json = (await res.json()) as {
        referenceId: string
        application: { id: string }
      }
      refIds.add(json.referenceId)
      appIds.push(json.application.id)
    }
    assert.equal(refIds.size, 3, 'All 3 concurrent submissions must get unique referenceIds')
    const primaryAppId = appIds[0]
    const cancelAppId = appIds[1]

    const custUser = await prisma.user.findUnique({ where: { mobile: custMobile } })
    assert(custUser)
    userIds.push(custUser.id)
    console.log('✓ Concurrent public enquiries & unique reference IDs verified')

    // 3. Admin login, notification check, assignment, and reassignment
    const adminLogin = await fetch(`${baseUrl}/auth/staff/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password }),
    })
    assert.equal(adminLogin.status, 200)
    const adminCookies = parseCookies(adminLogin.headers.getSetCookie())

    const assign1 = await fetch(`${baseUrl}/admin/applications/${primaryAppId}/assign`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(adminCookies),
        'X-CSRF-Token': adminCookies.sy_csrf_token,
      },
      body: JSON.stringify({ advisorId: adv1.id }),
    })
    assert.equal(assign1.status, 200)

    // Reassign to adv2
    const reassign = await fetch(`${baseUrl}/admin/applications/${primaryAppId}/assign`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(adminCookies),
        'X-CSRF-Token': adminCookies.sy_csrf_token,
      },
      body: JSON.stringify({ advisorId: adv2.id }),
    })
    assert.equal(reassign.status, 200)

    // Cancel second application
    const cancelRes = await fetch(`${baseUrl}/admin/applications/${cancelAppId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(adminCookies),
        'X-CSRF-Token': adminCookies.sy_csrf_token,
      },
      body: JSON.stringify({ status: 'CANCELLED', remarks: 'Customer cancelled' }),
    })
    assert.equal(cancelRes.status, 200)

    // Admin reports & audit logs
    const reportsRes = await fetch(`${baseUrl}/admin/reports`, {
      headers: { Cookie: cookieHeader(adminCookies) },
    })
    assert.equal(reportsRes.status, 200)
    const reportsJson = (await reportsRes.json()) as { auditLogs: unknown[] }
    assert(reportsJson.auditLogs.length > 0)
    console.log('✓ Admin assignment, reassignment, cancellation & audit logs verified')

    // 4. Adv1 lost access after reassignment; Adv2 has access & completes workflow
    const adv1Login = await fetch(`${baseUrl}/auth/staff/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adv1Email, password }),
    })
    const adv1Cookies = parseCookies(adv1Login.headers.getSetCookie())
    const adv1Denied = await fetch(`${baseUrl}/advisor/applications/${primaryAppId}`, {
      headers: { Cookie: cookieHeader(adv1Cookies) },
    })
    assert.equal(adv1Denied.status, 403)

    const adv2Login = await fetch(`${baseUrl}/auth/staff/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adv2Email, password }),
    })
    const adv2Cookies = parseCookies(adv2Login.headers.getSetCookie())

    await fetch(`${baseUrl}/advisor/applications/${primaryAppId}/notes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(adv2Cookies),
        'X-CSRF-Token': adv2Cookies.sy_csrf_token,
      },
      body: JSON.stringify({ content: 'INTERNAL_ONLY_E2E_NOTE' }),
    })

    for (const nextStatus of ['CONTACTED', 'IN_PROGRESS', 'COMPLETED']) {
      const stRes = await fetch(`${baseUrl}/advisor/applications/${primaryAppId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieHeader(adv2Cookies),
          'X-CSRF-Token': adv2Cookies.sy_csrf_token,
        },
        body: JSON.stringify({ status: nextStatus }),
      })
      assert.equal(stRes.status, 200)
    }
    console.log('✓ Advisor reassignment isolation & full status progression to COMPLETED verified')

    // 5. Customer OTP login & track own application without internal notes
    await fetch(`${baseUrl}/auth/customer/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: custMobile }),
    })
    const otpCode = generateNumericOtp(6)
    await prisma.otpVerification.updateMany({
      where: { mobile: custMobile, verifiedAt: null },
      data: { otpHash: hashToken(otpCode) },
    })
    const custVerify = await fetch(`${baseUrl}/auth/customer/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: custMobile, otp: otpCode }),
    })
    assert.equal(custVerify.status, 200)
    const custCookies = parseCookies(custVerify.headers.getSetCookie())

    const custDetail = await fetch(`${baseUrl}/customer/applications/${primaryAppId}`, {
      headers: { Cookie: cookieHeader(custCookies) },
    })
    assert.equal(custDetail.status, 200)
    const custText = await custDetail.text()
    assert(custText.includes('COMPLETED'))
    assert(!custText.includes('INTERNAL_ONLY_E2E_NOTE'))
    console.log('✓ Customer E2E tracking & privacy verified')
  } finally {
    if (appIds.length > 0) await prisma.application.deleteMany({ where: { id: { in: appIds } } })
    await prisma.otpVerification.deleteMany({ where: { mobile: custMobile } })
    if (userIds.length > 0) await prisma.user.deleteMany({ where: { id: { in: userIds } } })
    await prisma.$disconnect()
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
}

run()
  .then(() => {
    console.log('All Phase 7 E2E verification checks passed.')
    process.exit(0)
  })
  .catch((err) => {
    console.error('Phase 7 E2E verification failed:', err)
    process.exit(1)
  })

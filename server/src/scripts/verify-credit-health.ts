import assert from 'node:assert/strict'
import http from 'node:http'
import bcrypt from 'bcryptjs'
import { Role } from '@prisma/client'
import app from '../app'
import { prisma } from '../config/db'
import { ensureCreditHealthServicesSeeded } from '../services/creditHealth.service'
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

function mutatingHeaders(jar: Record<string, string>): Record<string, string> {
  const csrfToken =
    Object.entries(jar).find(([k]) => k.toLowerCase().includes('csrf'))?.[1] ?? ''
  return {
    'Content-Type': 'application/json',
    Cookie: cookieHeader(jar),
    Origin: 'http://localhost:3000',
    'x-csrf-token': csrfToken,
  }
}

async function loginCustomer(baseUrl: string, mobile: string, fullName: string) {
  const otp = generateNumericOtp(6)
  await prisma.otpVerification.create({
    data: {
      mobile,
      otpHash: hashToken(otp),
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    },
  })

  const res = await fetch(`${baseUrl}/auth/customer/otp/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3000' },
    body: JSON.stringify({ mobile, otp, fullName }),
  })
  assert.equal(res.status, 200, 'Customer OTP login should succeed')
  return parseCookies(res.headers.getSetCookie())
}

async function loginStaff(baseUrl: string, email: string, password: string) {
  const res = await fetch(`${baseUrl}/auth/staff/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3000' },
    body: JSON.stringify({ email, password }),
  })
  assert.equal(res.status, 200, 'Staff login should succeed')
  return parseCookies(res.headers.getSetCookie())
}

async function run() {
  await ensureCreditHealthServicesSeeded()

  const server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address() as { port: number }
  const baseUrl = `http://127.0.0.1:${address.port}/api/v1`

  const suffix = Date.now()
  const adminEmail = `ch-admin-${suffix}@syfinancial.local`
  const adminMobile = `91100${String(suffix).slice(-5)}`
  const adv1Email = `ch-adv1-${suffix}@syfinancial.local`
  const adv1Mobile = `91200${String(suffix).slice(-5)}`
  const adv2Email = `ch-adv2-${suffix}@syfinancial.local`
  const adv2Mobile = `91300${String(suffix).slice(-5)}`
  const cust1Mobile = `91400${String(suffix).slice(-5)}`
  const cust2Mobile = `91500${String(suffix).slice(-5)}`
  const password = 'Verify@Password123!'

  const userIds: string[] = []
  const requestIds: string[] = []
  let originalPrice: number | null = null
  let targetServiceId: string | null = null

  try {
    const passwordHash = await bcrypt.hash(password, 10)
    const [admin, adv1, adv2] = await Promise.all([
      prisma.user.create({
        data: {
          fullName: 'CH Test Admin',
          email: adminEmail,
          mobile: adminMobile,
          passwordHash,
          role: Role.SUPER_ADMIN,
          isActive: true,
        },
      }),
      prisma.user.create({
        data: {
          fullName: 'CH Test Advisor 1',
          email: adv1Email,
          mobile: adv1Mobile,
          passwordHash,
          role: Role.ADVISOR,
          isActive: true,
          advisorProfile: { create: {} },
        },
      }),
      prisma.user.create({
        data: {
          fullName: 'CH Test Advisor 2',
          email: adv2Email,
          mobile: adv2Mobile,
          passwordHash,
          role: Role.ADVISOR,
          isActive: true,
          advisorProfile: { create: {} },
        },
      }),
    ])
    userIds.push(admin.id, adv1.id, adv2.id)

    const cust1Jar = await loginCustomer(baseUrl, cust1Mobile, 'CH Customer One')
    const cust2Jar = await loginCustomer(baseUrl, cust2Mobile, 'CH Customer Two')
    const cust1User = await prisma.user.findUnique({ where: { mobile: cust1Mobile } })
    const cust2User = await prisma.user.findUnique({ where: { mobile: cust2Mobile } })
    if (cust1User) userIds.push(cust1User.id)
    if (cust2User) userIds.push(cust2User.id)

    const adminJar = await loginStaff(baseUrl, adminEmail, password)
    const adv1Jar = await loginStaff(baseUrl, adv1Email, password)
    const adv2Jar = await loginStaff(baseUrl, adv2Email, password)

    // 1. Customer can view active Credit Health services
    const svcRes = await fetch(`${baseUrl}/customer/credit-health/services`, {
      headers: { Cookie: cookieHeader(cust1Jar) },
    })
    assert.equal(svcRes.status, 200)
    const svcJson = (await svcRes.json()) as {
      services: Array<{ id: string; name: string; price: number }>
    }
    assert(svcJson.services.length >= 4, 'Should have at least 4 active Credit Health services')
    const reviewSvc = svcJson.services[0]
    targetServiceId = reviewSvc.id
    originalPrice = reviewSvc.price

    // 3. Customer cannot submit without consent
    const noConsentRes = await fetch(`${baseUrl}/customer/credit-health/requests`, {
      method: 'POST',
      headers: mutatingHeaders(cust1Jar),
      body: JSON.stringify({
        serviceId: reviewSvc.id,
        fullName: 'CH Customer One',
        mobile: cust1Mobile,
        preferredContactMethod: 'CALL',
        customerDescription: 'Need help understanding an old loan entry.',
        consentAccepted: false,
      }),
    })
    assert.equal(noConsentRes.status, 400, 'Submission without consent must be rejected')

    // 2. Customer can submit a request with valid consent
    const createRes = await fetch(`${baseUrl}/customer/credit-health/requests`, {
      method: 'POST',
      headers: mutatingHeaders(cust1Jar),
      body: JSON.stringify({
        serviceId: reviewSvc.id,
        fullName: 'CH Customer One',
        mobile: cust1Mobile,
        preferredContactMethod: 'WHATSAPP',
        preferredContactTime: 'Afternoon (12 pm – 4 pm)',
        customerDescription: 'Closed loan still showing open in my credit report.',
        consentAccepted: true,
      }),
    })
    assert.equal(createRes.status, 201, 'Valid Credit Health request should succeed')
    const createJson = (await createRes.json()) as {
      request: {
        id: string
        referenceNumber: string
        servicePriceSnapshot: number
        internalNotes?: string
      }
    }
    const reqId = createJson.request.id
    requestIds.push(reqId)
    assert.equal(createJson.request.servicePriceSnapshot, originalPrice)
    assert.equal('internalNotes' in createJson.request, false, 'Customer API must not return internalNotes')

    // 14. Super Admin notification created
    const adminNotif = await prisma.notification.findFirst({
      where: { userId: admin.id, type: 'CREDIT_HEALTH_REQUEST' },
    })
    assert(adminNotif, 'Super Admin should be notified of new Credit Health request')

    // 4. Customer can view their own requests
    const listOwnRes = await fetch(`${baseUrl}/customer/credit-health/requests`, {
      headers: { Cookie: cookieHeader(cust1Jar) },
    })
    assert.equal(listOwnRes.status, 200)
    const listOwnJson = (await listOwnRes.json()) as {
      requests: Array<{ id: string; internalNotes?: string }>
    }
    assert(listOwnJson.requests.some((r) => r.id === reqId))
    assert.equal('internalNotes' in listOwnJson.requests[0], false)

    // 5. Customer cannot view another customer's request
    const otherRes = await fetch(`${baseUrl}/customer/credit-health/requests/${reqId}`, {
      headers: { Cookie: cookieHeader(cust2Jar) },
    })
    assert.equal(otherRes.status, 403, 'Customer2 must not access Customer1 request')

    // 6. Customer cannot change request status
    const custStatusRes = await fetch(`${baseUrl}/admin/credit-health/requests/${reqId}/status`, {
      method: 'PATCH',
      headers: mutatingHeaders(cust1Jar),
      body: JSON.stringify({ status: 'COMPLETED' }),
    })
    assert.equal(custStatusRes.status, 403, 'Customer must not access admin status endpoint')

    // 10. Super Admin can view & assign advisor
    const adminListRes = await fetch(`${baseUrl}/admin/credit-health/requests`, {
      headers: { Cookie: cookieHeader(adminJar) },
    })
    assert.equal(adminListRes.status, 200)
    const assignRes = await fetch(`${baseUrl}/admin/credit-health/requests/${reqId}/assign`, {
      method: 'PATCH',
      headers: mutatingHeaders(adminJar),
      body: JSON.stringify({ advisorId: adv1.id }),
    })
    assert.equal(assignRes.status, 200)

    // 14. Advisor notification created
    const advNotif = await prisma.notification.findFirst({
      where: { userId: adv1.id, type: 'CREDIT_HEALTH_ASSIGNED' },
    })
    assert(advNotif, 'Assigned advisor should receive notification')

    // 7 & 8. Advisor 1 can view assigned request; Advisor 2 cannot
    const adv1DetailRes = await fetch(`${baseUrl}/advisor/credit-health/requests/${reqId}`, {
      headers: { Cookie: cookieHeader(adv1Jar) },
    })
    assert.equal(adv1DetailRes.status, 200)

    const adv2DetailRes = await fetch(`${baseUrl}/advisor/credit-health/requests/${reqId}`, {
      headers: { Cookie: cookieHeader(adv2Jar) },
    })
    assert.equal(adv2DetailRes.status, 403, 'Unassigned advisor must receive 403')

    // 9. Unassigned advisor cannot add customer-visible response
    const adv2RespRes = await fetch(`${baseUrl}/advisor/credit-health/requests/${reqId}/response`, {
      method: 'PATCH',
      headers: mutatingHeaders(adv2Jar),
      body: JSON.stringify({ advisorResponse: 'Unauthorized update', markGuidanceProvided: true }),
    })
    assert.equal(adv2RespRes.status, 403)

    // Advisor 1 adds internal note + customer-visible response
    const noteRes = await fetch(`${baseUrl}/advisor/credit-health/requests/${reqId}/notes`, {
      method: 'POST',
      headers: mutatingHeaders(adv1Jar),
      body: JSON.stringify({ note: 'PRIVATE_STAFF_ONLY_NOTE_XYZ' }),
    })
    assert.equal(noteRes.status, 200)

    const respRes = await fetch(`${baseUrl}/advisor/credit-health/requests/${reqId}/response`, {
      method: 'PATCH',
      headers: mutatingHeaders(adv1Jar),
      body: JSON.stringify({
        advisorResponse: 'Please request an NOC from the lender and submit a dispute via cibil.com.',
        markGuidanceProvided: true,
      }),
    })
    assert.equal(respRes.status, 200)

    // 13. Customer detail never leaks internalNotes
    const custDetailRes = await fetch(`${baseUrl}/customer/credit-health/requests/${reqId}`, {
      headers: { Cookie: cookieHeader(cust1Jar) },
    })
    assert.equal(custDetailRes.status, 200)
    const custDetailText = await custDetailRes.text()
    assert.equal(custDetailText.includes('PRIVATE_STAFF_ONLY_NOTE_XYZ'), false)
    assert.equal(custDetailText.includes('internalNotes'), false)

    // 11 & 12. Admin updates service price; old request snapshot stays unchanged
    const priceUpdateRes = await fetch(
      `${baseUrl}/admin/credit-health/services/${reviewSvc.id}`,
      {
        method: 'PATCH',
        headers: mutatingHeaders(adminJar),
        body: JSON.stringify({ price: originalPrice + 200 }),
      },
    )
    assert.equal(priceUpdateRes.status, 200)

    const afterPriceReq = await prisma.creditHealthRequest.findUnique({ where: { id: reqId } })
    assert.equal(
      afterPriceReq?.servicePriceSnapshot,
      originalPrice,
      'Existing request price snapshot must remain unchanged after service price update',
    )

    // 15. Audit logs recorded
    const logs = await prisma.auditLog.findMany({
      where: { entityType: 'CreditHealthRequest', entityId: reqId },
    })
    assert(logs.length >= 4, 'Audit logs should record create, assign, note, and response actions')

    console.log('ALL 15 CREDIT HEALTH VERIFICATION CHECKS PASSED')
  } finally {
    if (targetServiceId && originalPrice !== null) {
      await prisma.creditHealthService
        .update({ where: { id: targetServiceId }, data: { price: originalPrice } })
        .catch(() => undefined)
    }
    if (requestIds.length > 0) {
      await prisma.creditHealthRequest
        .deleteMany({ where: { id: { in: requestIds } } })
        .catch(() => undefined)
    }
    if (userIds.length > 0) {
      await prisma.notification.deleteMany({ where: { userId: { in: userIds } } }).catch(() => undefined)
      await prisma.auditLog.deleteMany({ where: { actorId: { in: userIds } } }).catch(() => undefined)
      await prisma.user.deleteMany({ where: { id: { in: userIds } } }).catch(() => undefined)
    }
    await prisma.$disconnect()
    server.close()
  }
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})

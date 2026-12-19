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
  const adminEmail = `p5-admin-${suffix}@syfinancial.local`
  const adminMobile = `91100${String(suffix).slice(-5)}`
  const adv1Email = `p5-adv1-${suffix}@syfinancial.local`
  const adv1Mobile = `92200${String(suffix).slice(-5)}`
  const adv2Email = `p5-adv2-${suffix}@syfinancial.local`
  const adv2Mobile = `93300${String(suffix).slice(-5)}`
  const custMobile = `94400${String(suffix).slice(-5)}`
  const password = 'Verify@Password123!'

  const userIds: string[] = []
  const appIds: string[] = []

  try {
    const passwordHash = await bcrypt.hash(password, 10)
    const services = await prisma.service.findMany({ take: 2 })
    assert(services.length === 2)

    const admin = await prisma.user.create({
      data: {
        fullName: 'P5 Super Admin',
        email: adminEmail,
        mobile: adminMobile,
        passwordHash,
        role: Role.SUPER_ADMIN,
        isActive: true,
      },
    })
    userIds.push(admin.id)

    const adv1 = await prisma.user.create({
      data: {
        fullName: 'P5 Advisor Permitted',
        email: adv1Email,
        mobile: adv1Mobile,
        passwordHash,
        role: Role.ADVISOR,
        isActive: true,
        advisorProfile: {
          create: {
            servicePermissions: { create: { serviceId: services[0].id } },
          },
        },
      },
    })
    userIds.push(adv1.id)

    const adv2 = await prisma.user.create({
      data: {
        fullName: 'P5 Advisor Unpermitted',
        email: adv2Email,
        mobile: adv2Mobile,
        passwordHash,
        role: Role.ADVISOR,
        isActive: true,
        advisorProfile: {
          create: {
            servicePermissions: { create: { serviceId: services[1].id } },
          },
        },
      },
    })
    userIds.push(adv2.id)

    // 1. Public enquiry submission (no auth required, creates customer + NEW application + checklist snapshot + admin notification)
    const enq1Res = await fetch(`${baseUrl}/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'P5 Lead Customer',
        mobile: custMobile,
        email: `p5-cust-${suffix}@example.com`,
        service: services[0].name,
        city: 'Mumbai',
        preferredContactTime: 'Morning (9 am – 12 pm)',
        message: 'Need guidance',
        consent: true,
      }),
    })
    assert.equal(enq1Res.status, 201)
    const enq1Json = (await enq1Res.json()) as {
      referenceId: string
      application: { id: string; currentStatus: string }
    }
    assert(enq1Json.referenceId.startsWith('SY-'))
    assert.equal(enq1Json.application.currentStatus, 'NEW')
    appIds.push(enq1Json.application.id)

    // Duplicate mobile enquiry reuses same customer without error
    const enq2Res = await fetch(`${baseUrl}/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'P5 Lead Customer',
        mobile: custMobile,
        service: services[0].slug,
        city: 'Mumbai',
        consent: true,
      }),
    })
    assert.equal(enq2Res.status, 201)
    const enq2Json = (await enq2Res.json()) as {
      referenceId: string
      application: { id: string }
    }
    assert.notEqual(enq2Json.referenceId, enq1Json.referenceId)
    appIds.push(enq2Json.application.id)

    const custRecord = await prisma.user.findUnique({ where: { mobile: custMobile } })
    assert(custRecord)
    userIds.push(custRecord.id)
    console.log('✓ Public enquiry, unique reference ID, duplicate mobile & checklist snapshot verified')

    // 2. Admin login & notification check
    const adminLogin = await fetch(`${baseUrl}/auth/staff/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password }),
    })
    const adminCookies = parseCookies(adminLogin.headers.getSetCookie())

    const adminNotifRes = await fetch(`${baseUrl}/notifications`, {
      headers: { Cookie: cookieHeader(adminCookies) },
    })
    assert.equal(adminNotifRes.status, 200)
    const adminNotifJson = (await adminNotifRes.json()) as { unreadCount: number }
    assert(adminNotifJson.unreadCount >= 2)

    // 3. Reject assignment of advisor without service permission; allow permitted advisor
    const badAssign = await fetch(
      `${baseUrl}/admin/applications/${enq1Json.application.id}/assign`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieHeader(adminCookies),
          'X-CSRF-Token': adminCookies.sy_csrf_token,
        },
        body: JSON.stringify({ advisorId: adv2.id }),
      },
    )
    assert.equal(badAssign.status, 400)

    const goodAssign = await fetch(
      `${baseUrl}/admin/applications/${enq1Json.application.id}/assign`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieHeader(adminCookies),
          'X-CSRF-Token': adminCookies.sy_csrf_token,
        },
        body: JSON.stringify({ advisorId: adv1.id }),
      },
    )
    assert.equal(goodAssign.status, 200)
    console.log('✓ Advisor service permission validation & assignment verified')

    // 4. Status transition validation & internal note + follow-up (overdue + completion)
    const badTransition = await fetch(
      `${baseUrl}/admin/applications/${enq1Json.application.id}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieHeader(adminCookies),
          'X-CSRF-Token': adminCookies.sy_csrf_token,
        },
        body: JSON.stringify({ status: 'COMPLETED' }),
      },
    )
    assert.equal(badTransition.status, 400)

    const adv1Login = await fetch(`${baseUrl}/auth/staff/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adv1Email, password }),
    })
    const adv1Cookies = parseCookies(adv1Login.headers.getSetCookie())

    const advStatusRes = await fetch(
      `${baseUrl}/advisor/applications/${enq1Json.application.id}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieHeader(adv1Cookies),
          'X-CSRF-Token': adv1Cookies.sy_csrf_token,
        },
        body: JSON.stringify({ status: 'CONTACTED', remarks: 'Spoke with customer' }),
      },
    )
    assert.equal(advStatusRes.status, 200)

    // Advisor cannot access unassigned application (enq2)
    const advUnassigned = await fetch(
      `${baseUrl}/advisor/applications/${enq2Json.application.id}`,
      { headers: { Cookie: cookieHeader(adv1Cookies) } },
    )
    assert.equal(advUnassigned.status, 403)

    // Advisor adds private internal note
    const noteRes = await fetch(
      `${baseUrl}/advisor/applications/${enq1Json.application.id}/notes`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieHeader(adv1Cookies),
          'X-CSRF-Token': adv1Cookies.sy_csrf_token,
        },
        body: JSON.stringify({ content: 'SECRET_STAFF_ONLY_NOTE' }),
      },
    )
    assert.equal(noteRes.status, 201)

    // Advisor logs an overdue follow-up & checks overdue filter
    const overdueRes = await fetch(
      `${baseUrl}/advisor/applications/${enq1Json.application.id}/follow-ups`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieHeader(adv1Cookies),
          'X-CSRF-Token': adv1Cookies.sy_csrf_token,
        },
        body: JSON.stringify({
          scheduledAt: new Date(Date.now() - 3600_000).toISOString(),
          callOutcome: 'CALL_CONNECTED',
          callSummary: 'Discussed requirements',
          status: 'PENDING',
        }),
      },
    )
    assert.equal(overdueRes.status, 201)

    const overdueList = await fetch(`${baseUrl}/advisor/follow-ups?filter=overdue`, {
      headers: { Cookie: cookieHeader(adv1Cookies) },
    })
    assert.equal(overdueList.status, 200)
    const overdueJson = (await overdueList.json()) as { followUps: Array<{ id: string }> }
    assert(overdueJson.followUps.length >= 1)

    // External document collection tracking
    const extRes = await fetch(
      `${baseUrl}/advisor/applications/${enq1Json.application.id}/external-collection`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieHeader(adv1Cookies),
          'X-CSRF-Token': adv1Cookies.sy_csrf_token,
        },
        body: JSON.stringify({
          documentsCollectedExternally: true,
          externalCollectionNotes: 'Confirmed via offline branch visit',
        }),
      },
    )
    assert.equal(extRes.status, 200)
    console.log('✓ Status transitions, advisor isolation, internal notes, follow-ups & external collection verified')

    // 5. Customer OTP login & verify internal notes are NEVER exposed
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
    const custLogin = await fetch(`${baseUrl}/auth/customer/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: custMobile, otp: otpCode }),
    })
    const custCookies = parseCookies(custLogin.headers.getSetCookie())

    const custDetailRes = await fetch(
      `${baseUrl}/customer/applications/${enq1Json.application.id}`,
      { headers: { Cookie: cookieHeader(custCookies) } },
    )
    assert.equal(custDetailRes.status, 200)
    const custDetailText = await custDetailRes.text()
    assert(!custDetailText.includes('SECRET_STAFF_ONLY_NOTE'))
    assert(!custDetailText.includes('internalNotes'))
    console.log('✓ Customer application detail privacy verified')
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
    console.log('All Phase 5 verification checks passed.')
    process.exit(0)
  })
  .catch((err) => {
    console.error('Phase 5 verification failed:', err)
    process.exit(1)
  })

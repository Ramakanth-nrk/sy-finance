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

// Minimal valid 1x1 PNG buffer
const VALID_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='

async function run() {
  const server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address() as { port: number }
  const baseUrl = `http://127.0.0.1:${address.port}/api/v1`

  const suffix = Date.now()
  const c1Mobile = `94000${String(suffix).slice(-5)}`
  const c2Mobile = `95000${String(suffix).slice(-5)}`
  const advisorEmail = `p3-advisor-${suffix}@syfinancial.local`
  const advisorMobile = `96000${String(suffix).slice(-5)}`
  const password = 'Verify@Password123!'

  const userIds: string[] = []
  let app2Id: string | null = null

  try {
    // 1. Unauthenticated access rejected
    const unauthRes = await fetch(`${baseUrl}/customer/dashboard`)
    assert.equal(unauthRes.status, 401)
    console.log('✓ Unauthenticated customer dashboard rejected (401)')

    // 2. Register & verify Customer 1 via OTP
    const otpReq = await fetch(`${baseUrl}/auth/customer/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: c1Mobile }),
    })
    assert.equal(otpReq.status, 200)

    const otpCode = generateNumericOtp(6)
    await prisma.otpVerification.updateMany({
      where: { mobile: c1Mobile, verifiedAt: null },
      data: { otpHash: hashToken(otpCode) },
    })

    const verifyRes = await fetch(`${baseUrl}/auth/customer/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mobile: c1Mobile,
        otp: otpCode,
        fullName: 'Phase3 Customer',
        email: `p3-cust-${suffix}@example.com`,
      }),
    })
    assert.equal(verifyRes.status, 200)
    const verifyJson = (await verifyRes.json()) as {
      user: { id: string; customerProfile: { id: string } }
    }
    userIds.push(verifyJson.user.id)
    const c1Cookies = parseCookies(verifyRes.headers.getSetCookie())

    // 3. Dashboard, Applications, Notifications, Profile GET
    const dashRes = await fetch(`${baseUrl}/customer/dashboard`, {
      headers: { Cookie: cookieHeader(c1Cookies) },
    })
    assert.equal(dashRes.status, 200)

    const appsRes = await fetch(`${baseUrl}/customer/applications`, {
      headers: { Cookie: cookieHeader(c1Cookies) },
    })
    assert.equal(appsRes.status, 200)

    const notifRes = await fetch(`${baseUrl}/customer/notifications`, {
      headers: { Cookie: cookieHeader(c1Cookies) },
    })
    assert.equal(notifRes.status, 200)

    const profRes = await fetch(`${baseUrl}/customer/profile`, {
      headers: { Cookie: cookieHeader(c1Cookies) },
    })
    assert.equal(profRes.status, 200)
    console.log('✓ Customer dashboard, applications, notifications & profile GET verified')

    // 4. Update profile
    const patchRes = await fetch(`${baseUrl}/customer/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(c1Cookies),
        'X-CSRF-Token': c1Cookies.sy_csrf_token,
      },
      body: JSON.stringify({
        fullName: 'Updated Customer',
        city: 'Pune',
        state: 'Maharashtra',
        occupation: 'Engineer',
      }),
    })
    assert.equal(patchRes.status, 200)
    console.log('✓ Customer profile update verified')

    // 5. Profile photo upload restrictions & valid upload + removal
    const badMimeRes = await fetch(`${baseUrl}/customer/profile/photo`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(c1Cookies),
        'X-CSRF-Token': c1Cookies.sy_csrf_token,
      },
      body: JSON.stringify({ mimeType: 'application/pdf', dataBase64: VALID_PNG_BASE64 }),
    })
    assert.equal(badMimeRes.status, 400)

    const fakePngRes = await fetch(`${baseUrl}/customer/profile/photo`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(c1Cookies),
        'X-CSRF-Token': c1Cookies.sy_csrf_token,
      },
      body: JSON.stringify({
        mimeType: 'image/png',
        dataBase64: Buffer.from('not-a-real-image-file').toString('base64'),
      }),
    })
    assert.equal(fakePngRes.status, 400)

    const validPhotoRes = await fetch(`${baseUrl}/customer/profile/photo`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(c1Cookies),
        'X-CSRF-Token': c1Cookies.sy_csrf_token,
      },
      body: JSON.stringify({ mimeType: 'image/png', dataBase64: VALID_PNG_BASE64 }),
    })
    assert.equal(validPhotoRes.status, 200)
    const photoJson = (await validPhotoRes.json()) as { profilePhotoUrl: string }
    assert(photoJson.profilePhotoUrl.includes('/uploads/profile-photos/'))

    const removePhotoRes = await fetch(`${baseUrl}/customer/profile/photo`, {
      method: 'DELETE',
      headers: {
        Cookie: cookieHeader(c1Cookies),
        'X-CSRF-Token': c1Cookies.sy_csrf_token,
      },
    })
    assert.equal(removePhotoRes.status, 200)
    console.log('✓ Profile photo validation, upload & removal verified')

    // 6. Customer data isolation & staff restriction
    const service = await prisma.service.findFirst()
    assert(service)

    const cust2 = await prisma.user.create({
      data: {
        fullName: 'Other Customer',
        mobile: c2Mobile,
        role: Role.CUSTOMER,
        isActive: true,
        customerProfile: { create: {} },
      },
      include: { customerProfile: true },
    })
    userIds.push(cust2.id)

    const app2 = await prisma.application.create({
      data: {
        referenceId: `SY-P3-${suffix}`,
        customerId: cust2.customerProfile!.id,
        serviceId: service.id,
        submittedFormData: {},
        currentStatus: ApplicationStatus.NEW,
        checklistSnapshot: [],
      },
    })
    app2Id = app2.id

    const crossCustRes = await fetch(`${baseUrl}/customer/applications/${app2.id}`, {
      headers: { Cookie: cookieHeader(c1Cookies) },
    })
    assert.equal(crossCustRes.status, 403)

    const passwordHash = await bcrypt.hash(password, 10)
    const advisor = await prisma.user.create({
      data: {
        fullName: 'P3 Advisor',
        email: advisorEmail,
        mobile: advisorMobile,
        passwordHash,
        role: Role.ADVISOR,
        isActive: true,
        advisorProfile: { create: {} },
      },
    })
    userIds.push(advisor.id)

    const advLogin = await fetch(`${baseUrl}/auth/staff/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: advisorEmail, password }),
    })
    assert.equal(advLogin.status, 200)
    const advCookies = parseCookies(advLogin.headers.getSetCookie())

    const staffOnCustRoute = await fetch(`${baseUrl}/customer/dashboard`, {
      headers: { Cookie: cookieHeader(advCookies) },
    })
    assert.equal(staffOnCustRoute.status, 403)
    console.log('✓ Customer data isolation & staff restriction verified')
  } finally {
    if (app2Id) await prisma.application.deleteMany({ where: { id: app2Id } })
    await prisma.otpVerification.deleteMany({ where: { mobile: c1Mobile } })
    if (userIds.length > 0) await prisma.user.deleteMany({ where: { id: { in: userIds } } })
    await prisma.$disconnect()
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
}

run()
  .then(() => {
    console.log('All Phase 3 verification checks passed.')
    process.exit(0)
  })
  .catch((err) => {
    console.error('Phase 3 verification failed:', err)
    process.exit(1)
  })

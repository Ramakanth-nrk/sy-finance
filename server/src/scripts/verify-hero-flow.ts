import assert from 'node:assert/strict'
import http from 'node:http'
import app from '../app'
import { prisma } from '../config/db'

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

  const suffix = String(Date.now()).slice(-7)
  const heroMobile = `91982${suffix}`
  const idempotencyKey = `hero-key-${Date.now()}`
  const createdAppIds: string[] = []
  let createdUserId: string | null = null

  try {
    const service = await prisma.service.findFirst({ where: { slug: 'personal-loan' } })
    assert(service, 'Personal Loan service must exist')

    // 1. Request OTP for new customer
    const otpReq = await fetch(`${baseUrl}/auth/customer/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: heroMobile }),
    })
    assert.equal(otpReq.status, 200)
    const otpJson = (await otpReq.json()) as { developmentOtp?: string }
    assert(otpJson.developmentOtp && /^\d{6}$/.test(otpJson.developmentOtp))

    // 2. Wrong OTP rejected
    const badVerify = await fetch(`${baseUrl}/auth/customer/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: heroMobile, otp: '000000', fullName: 'Hero Customer' }),
    })
    assert.equal(badVerify.status, 400)

    // 3. Correct OTP verifies & registers customer
    const goodVerify = await fetch(`${baseUrl}/auth/customer/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mobile: heroMobile,
        otp: otpJson.developmentOtp,
        fullName: 'Hero Customer',
      }),
    })
    assert.equal(goodVerify.status, 200)
    const verifyJson = (await goodVerify.json()) as { user: { id: string } }
    createdUserId = verifyJson.user.id
    const cookies = parseCookies(goodVerify.headers.getSetCookie())

    // 4. Submit authenticated application (without city, with spoofed mobile in body -> server derives session mobile)
    const submit1 = await fetch(`${baseUrl}/applications`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(cookies),
        'X-CSRF-Token': cookies.sy_csrf_token,
      },
      body: JSON.stringify({
        fullName: 'Hero Customer',
        mobile: '910000000000',
        service: service.id,
        preferredContactTime: '10 AM – 1 PM',
        idempotencyKey,
        consent: true,
      }),
    })
    assert.equal(submit1.status, 201)
    const sub1Json = (await submit1.json()) as {
      referenceId: string
      application: { id: string }
    }
    createdAppIds.push(sub1Json.application.id)

    // 5. Retry with same idempotencyKey -> returns same referenceId, no duplicate created
    const submit2 = await fetch(`${baseUrl}/applications`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(cookies),
        'X-CSRF-Token': cookies.sy_csrf_token,
      },
      body: JSON.stringify({
        fullName: 'Hero Customer',
        mobile: heroMobile,
        service: service.id,
        preferredContactTime: '10 AM – 1 PM',
        idempotencyKey,
        consent: true,
      }),
    })
    assert.equal(submit2.status, 200)
    const sub2Json = (await submit2.json()) as { referenceId: string }
    assert.equal(sub2Json.referenceId, sub1Json.referenceId)

    // 6. Customer dashboard sees the application
    const appsRes = await fetch(`${baseUrl}/customer/applications`, {
      headers: { Cookie: cookieHeader(cookies) },
    })
    assert.equal(appsRes.status, 200)
    const appsJson = (await appsRes.json()) as {
      applications: Array<{ referenceId: string }>
    }
    assert.equal(appsJson.applications.length, 1)
    assert.equal(appsJson.applications[0].referenceId, sub1Json.referenceId)
    console.log('✓ Hero OTP -> registration -> session derivation -> idempotency -> dashboard verified')
  } finally {
    if (createdAppIds.length > 0) {
      await prisma.application.deleteMany({ where: { id: { in: createdAppIds } } })
    }
    await prisma.otpVerification.deleteMany({ where: { mobile: heroMobile } })
    if (createdUserId) {
      await prisma.user.deleteMany({ where: { id: createdUserId } })
    }
    await prisma.$disconnect()
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
}

run()
  .then(() => {
    console.log('All Hero flow verification checks passed.')
    process.exit(0)
  })
  .catch((err) => {
    console.error('Hero flow verification failed:', err)
    process.exit(1)
  })

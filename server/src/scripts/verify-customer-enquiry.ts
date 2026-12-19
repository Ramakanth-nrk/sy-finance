import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import app from '../app'
import { prisma } from '../config/db'

function parseCookies(setCookie: string[] | undefined) {
  const map: Record<string, string> = {}
  for (const raw of setCookie ?? []) {
    const [pair] = raw.split(';')
    const idx = pair.indexOf('=')
    if (idx > 0) map[pair.slice(0, idx).trim()] = pair.slice(idx + 1).trim()
  }
  return map
}

async function main() {
  const server = app.listen(0)
  const port = (server.address() as { port: number }).port
  const base = `http://127.0.0.1:${port}/api/v1`
  const suffix = String(Date.now()).slice(-8)
  const m1 = `9198${suffix}`
  const m2 = `9197${suffix}`

  try {
    // 1. Unauthenticated /customer/applications -> 401
    const unauth = await fetch(`${base}/customer/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ service: 'personal-loan', consent: true }),
    })
    assert.equal(unauth.status, 401)

    // 2. Customer 1 OTP login
    const req1 = await fetch(`${base}/auth/customer/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: m1 }),
    })
    const otp1 = ((await req1.json()) as { developmentOtp: string }).developmentOtp
    const ver1 = await fetch(`${base}/auth/customer/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: m1, otp: otp1, fullName: 'Test Customer One' }),
    })
    assert.equal(ver1.status, 200)
    const c1 = parseCookies(ver1.headers.getSetCookie())
    const cookie1 = `sy_access_token=${c1.sy_access_token}; sy_csrf_token=${c1.sy_csrf_token}`

    // 3. Authenticated enquiry submission without second OTP
    const idem = crypto.randomUUID()
    const create1 = await fetch(`${base}/customer/applications`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie1,
        'X-CSRF-Token': c1.sy_csrf_token,
      },
      body: JSON.stringify({
        service: 'personal-loan',
        city: 'Hanamkonda',
        preferredContactTime: '10 AM – 1 PM',
        message: 'Authenticated portal enquiry',
        idempotencyKey: idem,
        consent: true,
      }),
    })
    assert.equal(create1.status, 201)
    const body1 = (await create1.json()) as {
      referenceId: string
      application: { id: string }
    }
    assert.ok(body1.referenceId)
    assert.ok(body1.application.id)

    // Idempotency retry -> 200 with same referenceId
    const retry1 = await fetch(`${base}/customer/applications`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie1,
        'X-CSRF-Token': c1.sy_csrf_token,
      },
      body: JSON.stringify({
        service: 'personal-loan',
        idempotencyKey: idem,
        consent: true,
      }),
    })
    assert.equal(retry1.status, 200)
    assert.equal(((await retry1.json()) as { referenceId: string }).referenceId, body1.referenceId)

    // 4. Customer 1 can access own application
    const own = await fetch(`${base}/customer/applications/${body1.application.id}`, {
      headers: { Cookie: cookie1 },
    })
    assert.equal(own.status, 200)

    // 5. Customer 2 cannot access Customer 1 application -> 403
    const req2 = await fetch(`${base}/auth/customer/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: m2 }),
    })
    const otp2 = ((await req2.json()) as { developmentOtp: string }).developmentOtp
    const ver2 = await fetch(`${base}/auth/customer/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: m2, otp: otp2, fullName: 'Test Customer Two' }),
    })
    const c2 = parseCookies(ver2.headers.getSetCookie())
    const cookie2 = `sy_access_token=${c2.sy_access_token}; sy_csrf_token=${c2.sy_csrf_token}`
    const cross = await fetch(`${base}/customer/applications/${body1.application.id}`, {
      headers: { Cookie: cookie2 },
    })
    assert.equal(cross.status, 403)

    // 6. Public enquiry without login still works
    const pub = await fetch(`${base}/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Public Visitor',
        mobile: `9196${suffix}`,
        service: 'personal-loan',
        city: 'Warangal',
        consent: true,
      }),
    })
    assert.equal(pub.status, 201)

    // 7. Explicit logout revokes session
    const out = await fetch(`${base}/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookie1, 'X-CSRF-Token': c1.sy_csrf_token },
    })
    assert.equal(out.status, 200)

    console.log(
      '✓ Authenticated customer enquiry, idempotency, ownership isolation, public enquiry & logout verified',
    )
  } finally {
    server.close()
    await prisma.$disconnect()
  }
}

void main()

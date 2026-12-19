import assert from 'node:assert/strict'
import http from 'node:http'
import app from '../app'
import { prisma } from '../config/db'
import { env } from '../config/env'

async function run() {
  const server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address() as { port: number }
  const baseUrl = `http://127.0.0.1:${address.port}${env.API_PREFIX}`

  const testMobile = `98765${String(Date.now()).slice(-5)}`

  try {
    // Test 1: In staging test mode without allowlist, any mobile number receives fixed test OTP 123456
    const regReqRes = await fetch(`${baseUrl}/auth/customer/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: env.ALLOWED_ORIGINS[0] },
      body: JSON.stringify({ mobile: testMobile }),
    })
    assert.equal(regReqRes.status, 200, 'Customer registration OTP request must succeed in staging test mode')
    const regReqJson = (await regReqRes.json()) as {
      success: boolean
      otpDeliveryMode?: string
      testOtp?: string
    }
    assert.equal(regReqJson.otpDeliveryMode, 'test')
    assert.equal(regReqJson.testOtp, '123456')

    // Test 2: Wrong OTP fails and increments attempts
    const wrongVerify = await fetch(`${baseUrl}/auth/customer/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: env.ALLOWED_ORIGINS[0] },
      body: JSON.stringify({ mobile: testMobile, otp: '000000', fullName: 'Test OTP User' }),
    })
    assert.equal(wrongVerify.status, 400)

    // Test 3: Valid test OTP verifies and registers customer
    const rightVerify = await fetch(`${baseUrl}/auth/customer/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: env.ALLOWED_ORIGINS[0] },
      body: JSON.stringify({ mobile: testMobile, otp: '123456', fullName: 'Test OTP User' }),
    })
    assert.equal(rightVerify.status, 200)
    const verifyJson = (await rightVerify.json()) as { success: boolean; user: { role: string } }
    assert.equal(verifyJson.user.role, 'CUSTOMER')

    // Clear OTP records so existing-user login can immediately request a fresh OTP
    await prisma.otpVerification.deleteMany({ where: { mobile: testMobile } })

    // Test 4: Existing customer login with same fixed test OTP 123456
    const loginReqRes = await fetch(`${baseUrl}/auth/customer/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: env.ALLOWED_ORIGINS[0] },
      body: JSON.stringify({ mobile: testMobile }),
    })
    assert.equal(loginReqRes.status, 200)
    const loginReqJson = (await loginReqRes.json()) as { testOtp?: string }
    assert.equal(loginReqJson.testOtp, '123456')

    const loginVerify = await fetch(`${baseUrl}/auth/customer/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: env.ALLOWED_ORIGINS[0] },
      body: JSON.stringify({ mobile: testMobile, otp: '123456' }),
    })
    assert.equal(loginVerify.status, 200)

    console.log('OTP TEST MODE VERIFICATION PASSED (REGISTER + LOGIN)')
  } finally {
    const user = await prisma.user.findUnique({ where: { mobile: testMobile } })
    if (user) {
      await prisma.auditLog.deleteMany({ where: { actorId: user.id } }).catch(() => undefined)
      await prisma.refreshToken.deleteMany({ where: { userId: user.id } }).catch(() => undefined)
      await prisma.user.delete({ where: { id: user.id } }).catch(() => undefined)
    }
    await prisma.otpVerification
      .deleteMany({ where: { mobile: testMobile } })
      .catch(() => undefined)
    await prisma.$disconnect()
    server.close()
  }
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})

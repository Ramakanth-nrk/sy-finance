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
  const adminEmail = `p6-admin-${suffix}@syfinancial.local`
  const adminMobile = `95500${String(suffix).slice(-5)}`
  const advEmail = `p6-adv-${suffix}@syfinancial.local`
  const advMobile = `96600${String(suffix).slice(-5)}`
  const custMobile = `97700${String(suffix).slice(-5)}`
  const password = 'Verify@Password123!'

  const userIds: string[] = []
  let createdCategoryId: string | null = null
  let createdServiceId: string | null = null
  let createdAppId: string | null = null

  try {
    const passwordHash = await bcrypt.hash(password, 10)

    const admin = await prisma.user.create({
      data: {
        fullName: 'P6 Super Admin',
        email: adminEmail,
        mobile: adminMobile,
        passwordHash,
        role: Role.SUPER_ADMIN,
        isActive: true,
      },
    })
    userIds.push(admin.id)

    const advisor = await prisma.user.create({
      data: {
        fullName: 'P6 Advisor',
        email: advEmail,
        mobile: advMobile,
        passwordHash,
        role: Role.ADVISOR,
        isActive: true,
        advisorProfile: { create: {} },
      },
    })
    userIds.push(advisor.id)

    // 1. Public services & detail
    const pubListRes = await fetch(`${baseUrl}/services`)
    assert.equal(pubListRes.status, 200)
    const pubListJson = (await pubListRes.json()) as {
      services: Array<{ slug: string }>
      disclaimer: string
    }
    assert(pubListJson.services.length >= 14)
    assert(pubListJson.disclaimer.includes('indicative'))

    const pubDetailRes = await fetch(`${baseUrl}/services/personal-loan`)
    assert.equal(pubDetailRes.status, 200)
    console.log('✓ Public services list & detail verified')

    // 2. Login Super Admin, Advisor, Customer
    const adminLogin = await fetch(`${baseUrl}/auth/staff/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password }),
    })
    const adminCookies = parseCookies(adminLogin.headers.getSetCookie())

    const advLogin = await fetch(`${baseUrl}/auth/staff/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: advEmail, password }),
    })
    const advCookies = parseCookies(advLogin.headers.getSetCookie())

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
    const custJson = (await custLogin.json()) as { user: { id: string } }
    userIds.push(custJson.user.id)
    const custCookies = parseCookies(custLogin.headers.getSetCookie())

    // 3. RBAC: Advisor & Customer blocked from /admin/categories & /admin/services
    const advBlocked = await fetch(`${baseUrl}/admin/categories`, {
      headers: { Cookie: cookieHeader(advCookies) },
    })
    assert.equal(advBlocked.status, 403)

    const custBlocked = await fetch(`${baseUrl}/admin/services`, {
      headers: { Cookie: cookieHeader(custCookies) },
    })
    assert.equal(custBlocked.status, 403)
    console.log('✓ Admin-only service & category RBAC verified')

    // 4. Super Admin creates category, service & checklist items
    const catRes = await fetch(`${baseUrl}/admin/categories`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(adminCookies),
        'X-CSRF-Token': adminCookies.sy_csrf_token,
      },
      body: JSON.stringify({ name: `P6 Category ${suffix}` }),
    })
    assert.equal(catRes.status, 201)
    const catJson = (await catRes.json()) as { category: { id: string } }
    createdCategoryId = catJson.category.id

    const svcRes = await fetch(`${baseUrl}/admin/services`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(adminCookies),
        'X-CSRF-Token': adminCookies.sy_csrf_token,
      },
      body: JSON.stringify({
        categoryId: createdCategoryId,
        name: `P6 Service ${suffix}`,
        shortDescription: 'Dynamic test service description',
      }),
    })
    assert.equal(svcRes.status, 201)
    const svcJson = (await svcRes.json()) as { service: { id: string; slug: string } }
    createdServiceId = svcJson.service.id

    const item1Res = await fetch(`${baseUrl}/admin/services/${createdServiceId}/checklists`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(adminCookies),
        'X-CSRF-Token': adminCookies.sy_csrf_token,
      },
      body: JSON.stringify({ documentName: 'Original Doc A', isRequired: true }),
    })
    assert.equal(item1Res.status, 201)
    const item1Json = (await item1Res.json()) as { item: { id: string } }

    const item2Res = await fetch(`${baseUrl}/admin/services/${createdServiceId}/checklists`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(adminCookies),
        'X-CSRF-Token': adminCookies.sy_csrf_token,
      },
      body: JSON.stringify({ documentName: 'Original Doc B', isRequired: false }),
    })
    assert.equal(item2Res.status, 201)
    const item2Json = (await item2Res.json()) as { item: { id: string } }

    // Reorder checklist items
    const reorderRes = await fetch(
      `${baseUrl}/admin/services/${createdServiceId}/checklists/reorder`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieHeader(adminCookies),
          'X-CSRF-Token': adminCookies.sy_csrf_token,
        },
        body: JSON.stringify({ orderedIds: [item2Json.item.id, item1Json.item.id] }),
      },
    )
    assert.equal(reorderRes.status, 200)

    // 5. Submit an application & verify snapshot is preserved even after checklist item is updated/deleted
    const enqRes = await fetch(`${baseUrl}/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'P6 Customer',
        mobile: custMobile,
        service: svcJson.service.slug,
        city: 'Delhi',
        consent: true,
      }),
    })
    assert.equal(enqRes.status, 201)
    const enqJson = (await enqRes.json()) as { application: { id: string } }
    createdAppId = enqJson.application.id

    // Modify & delete checklist item on the service
    await fetch(`${baseUrl}/admin/checklists/${item1Json.item.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(adminCookies),
        'X-CSRF-Token': adminCookies.sy_csrf_token,
      },
      body: JSON.stringify({ documentName: 'Modified Doc A' }),
    })
    await fetch(`${baseUrl}/admin/checklists/${item2Json.item.id}`, {
      method: 'DELETE',
      headers: {
        Cookie: cookieHeader(adminCookies),
        'X-CSRF-Token': adminCookies.sy_csrf_token,
      },
    })

    // Previously submitted application snapshot must still contain Original Doc A and Original Doc B
    const savedApp = await prisma.application.findUnique({
      where: { id: createdAppId },
      select: { checklistSnapshot: true },
    })
    const snapshotText = JSON.stringify(savedApp?.checklistSnapshot)
    assert(snapshotText.includes('Original Doc A'))
    assert(snapshotText.includes('Original Doc B'))
    assert(!snapshotText.includes('Modified Doc A'))
    console.log('✓ Dynamic category/service/checklist CRUD, reorder & snapshot preservation verified')

    // 6. Deactivate service -> public detail must return 404
    const deactSvc = await fetch(`${baseUrl}/admin/services/${createdServiceId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader(adminCookies),
        'X-CSRF-Token': adminCookies.sy_csrf_token,
      },
      body: JSON.stringify({ isActive: false }),
    })
    assert.equal(deactSvc.status, 200)

    const hiddenRes = await fetch(`${baseUrl}/services/${svcJson.service.slug}`)
    assert.equal(hiddenRes.status, 404)
    console.log('✓ Deactivated service hidden from public API (404) verified')
  } finally {
    if (createdAppId) await prisma.application.deleteMany({ where: { id: createdAppId } })
    if (createdServiceId) await prisma.service.deleteMany({ where: { id: createdServiceId } })
    if (createdCategoryId) await prisma.serviceCategory.deleteMany({ where: { id: createdCategoryId } })
    await prisma.otpVerification.deleteMany({ where: { mobile: custMobile } })
    if (userIds.length > 0) await prisma.user.deleteMany({ where: { id: { in: userIds } } })
    await prisma.$disconnect()
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
}

run()
  .then(() => {
    console.log('All Phase 6 verification checks passed.')
    process.exit(0)
  })
  .catch((err) => {
    console.error('Phase 6 verification failed:', err)
    process.exit(1)
  })

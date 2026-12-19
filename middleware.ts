import { NextRequest, NextResponse } from 'next/server'

function decodeJwtRole(token: string): string | null {
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const json = atob(base64)
    const payload = JSON.parse(json) as { role?: string }
    return payload.role ?? null
  } catch {
    return null
  }
}

function isCrossOriginApi(request: NextRequest): boolean {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL
  if (!apiUrl) return false
  try {
    const apiHost = new URL(apiUrl).hostname
    return apiHost !== request.nextUrl.hostname
  } catch {
    return false
  }
}

export function middleware(request: NextRequest) {
  // When frontend (Vercel) and backend (Render) are on different domains,
  // auth cookies live on the backend domain; client portal layouts verify via /auth/me.
  if (isCrossOriginApi(request)) {
    return NextResponse.next()
  }

  const { pathname } = request.nextUrl
  const accessToken = request.cookies.get('sy_access_token')?.value
  const csrfToken = request.cookies.get('sy_csrf_token')?.value
  const role = accessToken ? decodeJwtRole(accessToken) : null

  if (pathname.startsWith('/dashboard')) {
    // If accessToken expired (15m) but csrfToken (7d) is present, allow layout to run refreshSession().
    if (!accessToken && !csrfToken) {
      const loginUrl = new URL('/login', request.url)
      loginUrl.searchParams.set('next', pathname)
      return NextResponse.redirect(loginUrl)
    }
    if (role && role !== 'CUSTOMER') {
      const target = role === 'SUPER_ADMIN' ? '/admin' : role === 'ADVISOR' ? '/advisor' : '/'
      return NextResponse.redirect(new URL(target, request.url))
    }
  }

  if (pathname.startsWith('/admin')) {
    if (!accessToken && !csrfToken) {
      const loginUrl = new URL('/staff/login', request.url)
      loginUrl.searchParams.set('next', pathname)
      return NextResponse.redirect(loginUrl)
    }
    if (role && role !== 'SUPER_ADMIN') {
      const target = role === 'ADVISOR' ? '/advisor' : '/dashboard'
      return NextResponse.redirect(new URL(target, request.url))
    }
  }

  if (pathname.startsWith('/advisor')) {
    if (!accessToken && !csrfToken) {
      const loginUrl = new URL('/staff/login', request.url)
      loginUrl.searchParams.set('next', pathname)
      return NextResponse.redirect(loginUrl)
    }
    if (role && role !== 'ADVISOR') {
      const target = role === 'SUPER_ADMIN' ? '/admin' : '/dashboard'
      return NextResponse.redirect(new URL(target, request.url))
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/dashboard/:path*', '/admin/:path*', '/advisor/:path*'],
}

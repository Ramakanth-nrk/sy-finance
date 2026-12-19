'use client'

import { usePathname } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'

export default function PublicShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isPortalRoute =
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/advisor')

  if (isPortalRoute) {
    return <>{children}</>
  }

  return (
    <>
      <Navbar />
      <div className="pt-[78px]">{children}</div>
      <Footer />
    </>
  )
}

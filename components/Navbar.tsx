'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import BrandLogo from '@/components/BrandLogo'

const navLinks = [
  { href: '/', label: 'Home' },
  { href: '/services', label: 'Services' },
  { href: '/#how-it-works', label: 'How It Works' },
  { href: '/faq', label: 'FAQs' },
  { href: '/contact', label: 'Contact Us' },
]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const [activeHash, setActiveHash] = useState('')
  const pathname = usePathname()

  useEffect(() => {
    const syncHash = () => setActiveHash(window.location.hash || '')
    syncHash()
    window.addEventListener('hashchange', syncHash)
    return () => window.removeEventListener('hashchange', syncHash)
  }, [pathname])

  const isLinkActive = (href: string) => {
    if (href === '/') {
      return pathname === '/' && activeHash !== '#how-it-works'
    }
    if (href === '/#how-it-works') {
      return pathname === '/' && activeHash === '#how-it-works'
    }
    if (href === '/services') {
      return pathname === '/services' || pathname.startsWith('/services/')
    }
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-[78px] bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] shadow-[0_2px_16px_rgba(20,36,58,0.06)]">
      <nav
        className="mx-auto max-w-[1200px] h-full px-4 sm:px-6 flex items-center justify-between lg:grid lg:grid-cols-[1fr_auto_1fr] gap-4"
        aria-label="Main navigation"
      >
        {/* Left: Logo */}
        <Link
          href="/"
          onClick={() => {
            setActiveHash('')
            setOpen(false)
          }}
          className="shrink-0 flex items-center justify-self-start"
        >
          <BrandLogo variant="header" />
        </Link>

        {/* Middle: Nav items */}
        <div className="hidden lg:flex items-center justify-center gap-2 justify-self-center">
          {navLinks.map((link) => {
            const active = isLinkActive(link.href)
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() =>
                  setActiveHash(link.href === '/#how-it-works' ? '#how-it-works' : '')
                }
                aria-current={active ? 'page' : undefined}
                className={`relative px-3.5 py-2 rounded-lg text-sm whitespace-nowrap transition-all ${
                  active
                    ? 'font-semibold text-[#292A87] bg-[#292A87]/8'
                    : 'font-medium text-[#64748B] hover:text-[#292A87] hover:bg-[#F5F8FC]'
                }`}
              >
                {link.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0.5 left-3.5 right-3.5 h-[2px] rounded-full bg-gradient-to-r from-[#292A87] to-[#08A85A]"
                  />
                )}
              </Link>
            )
          })}
        </div>

        {/* Right: Customer Login & Submit an Enquiry */}
        <div className="hidden lg:flex items-center justify-end gap-3 justify-self-end">
          <Link
            href="/login"
            className="inline-flex items-center justify-center h-10 px-4 text-sm font-semibold text-[#14243A] bg-white border border-[#E2E8F0] rounded-lg hover:border-[#292A87]/50 hover:text-[#292A87] hover:bg-[#F5F8FC] transition-colors whitespace-nowrap"
          >
            Login
          </Link>
          <Link
            href="/contact"
            className="btn-brand-gradient inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg text-sm whitespace-nowrap"
          >
            Enquiry <ArrowUpRight size={15} />
          </Link>
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={open}
          className="lg:hidden grid h-10 w-10 place-items-center border border-[#E2E8F0] rounded-lg bg-white text-[#14243A]"
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </nav>

      {/* Mobile drawer */}
      {open && (
        <div className="lg:hidden bg-white border-b border-[#E2E8F0] shadow-lg px-4 py-4 space-y-1.5">
          {navLinks.map((link) => {
            const active = isLinkActive(link.href)
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => {
                  setActiveHash(link.href === '/#how-it-works' ? '#how-it-works' : '')
                  setOpen(false)
                }}
                aria-current={active ? 'page' : undefined}
                className={`block py-2.5 px-3 rounded-lg text-sm transition-colors ${
                  active
                    ? 'font-semibold text-[#292A87] bg-[#292A87]/8'
                    : 'font-medium text-[#14243A] hover:text-[#292A87] hover:bg-[#F5F8FC]'
                }`}
              >
                {link.label}
              </Link>
            )
          })}
          <div className="pt-3 flex flex-col sm:flex-row gap-2.5">
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="inline-flex items-center justify-center h-10 px-4 text-sm font-semibold text-[#14243A] bg-white border border-[#E2E8F0] rounded-lg w-full sm:w-auto"
            >
              Login
            </Link>
            <Link
              href="/contact"
              onClick={() => setOpen(false)}
              className="btn-brand-gradient inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg text-sm w-full sm:w-auto"
            >
              Enquiry <ArrowUpRight size={15} />
            </Link>
          </div>
        </div>
      )}
    </header>
  )
}

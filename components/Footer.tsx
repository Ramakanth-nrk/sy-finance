import Link from 'next/link'
import BrandLogo from '@/components/BrandLogo'
import { OFFICIAL_CONTACT } from '@/lib/contact'

export default function Footer() {
  return (
    <footer className="bg-white text-[#14243A] border-t border-[#CBD5E1]/80">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-12 sm:py-14 grid grid-cols-1 md:grid-cols-[1.2fr_1fr_1fr] gap-10 items-start">
        <div className="flex flex-col gap-3.5">
          <Link href="/" className="inline-flex items-center self-start">
            <BrandLogo variant="footer" />
          </Link>
          <p className="text-[15px] text-[#334155] leading-relaxed max-w-sm">
            Financial services facilitator platform — Not a lender or credit bureau. Human-guided assistance for loans, CIBIL guidance, insurance enquiries, and financial consultation.
          </p>
          <p className="text-sm text-[#475569] leading-relaxed max-w-sm">
            {OFFICIAL_CONTACT.fullAddress}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-8 text-[15px]">
          <div className="flex flex-col gap-3">
            <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-[#292A87]">
              Explore
            </p>
            <ul className="flex flex-col gap-2.5 text-[#334155] font-medium list-none p-0 m-0">
              <li><Link href="/services" className="hover:text-[#292A87] transition-colors">Services</Link></li>
              <li><Link href="/#how-it-works" className="hover:text-[#292A87] transition-colors">How It Works</Link></li>
              <li><Link href="/about" className="hover:text-[#292A87] transition-colors">About Us</Link></li>
              <li><Link href="/faq" className="hover:text-[#292A87] transition-colors">FAQs</Link></li>
            </ul>
          </div>
          <div className="flex flex-col gap-3">
            <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-[#292A87]">
              Portals &amp; Legal
            </p>
            <ul className="flex flex-col gap-2.5 text-[#334155] font-medium list-none p-0 m-0">
              <li><Link href="/login" className="hover:text-[#292A87] transition-colors">Customer Login</Link></li>
              <li><Link href="/contact" className="hover:text-[#292A87] transition-colors">Contact Us</Link></li>
              <li><Link href="/privacy" className="hover:text-[#292A87] transition-colors">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-[#292A87] transition-colors">Terms &amp; Conditions</Link></li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col gap-3 text-[15px]">
          <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-[#047857]">
            Support Desk
          </p>
          <p className="text-sm font-semibold text-[#14243A]">
            Contact: {OFFICIAL_CONTACT.contactPerson}
          </p>
          <div className="flex flex-col gap-2">
            <a
              href={OFFICIAL_CONTACT.primaryMobileHref}
              className="text-[#14243A] font-bold text-base hover:text-[#292A87] transition-colors"
            >
              {OFFICIAL_CONTACT.primaryMobile}
            </a>
            <a
              href={OFFICIAL_CONTACT.alternateMobileHref}
              className="text-[#14243A] font-bold text-base hover:text-[#292A87] transition-colors"
            >
              {OFFICIAL_CONTACT.alternateMobile}
            </a>
            <a
              href={OFFICIAL_CONTACT.emailHref}
              className="text-[#334155] font-medium hover:text-[#292A87] transition-colors"
            >
              {OFFICIAL_CONTACT.email}
            </a>
          </div>
          <p className="text-[#475569] text-sm">{OFFICIAL_CONTACT.hours}</p>
        </div>
      </div>

      <div className="border-t border-[#CBD5E1]/70 bg-[#F1F5F9]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[13px] leading-relaxed text-[#334155]">
          <span className="font-semibold text-[#14243A]">
            © {new Date().getFullYear()} SY Financial Services. All rights reserved.
          </span>
          <span>
            Final eligibility, approval, and pricing decisions are made independently by the respective bank, NBFC, insurer, or credit bureau.
          </span>
        </div>
      </div>
    </footer>
  )
}

interface BrandLogoProps {
  variant?: 'header' | 'footer'
}

export default function BrandLogo({ variant = 'header' }: BrandLogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5 shrink-0">
      <img
        src="/logo.png"
        alt="SY Financial Services"
        className={
          variant === 'header'
            ? 'h-11 sm:h-12 w-auto max-w-none object-contain block'
            : 'h-11 w-auto max-w-none object-contain block'
        }
      />
      <span className="leading-tight">
        <span
          className="block text-sm sm:text-base font-extrabold tracking-tight text-[#082B51]"
          style={{ fontFamily: 'var(--font-mulish), Arial, sans-serif' }}
        >
          SY Financial Services
        </span>
        <span className="block text-[10px] font-semibold tracking-[0.08em] uppercase text-[#08A85A]">
          We See You Grow
        </span>
      </span>
    </span>
  )
}

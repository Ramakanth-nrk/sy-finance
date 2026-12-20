'use client'

import React from 'react'

export type BrandLoaderVariant = 'fullscreen' | 'section' | 'inline' | 'compact'

export interface BrandLoaderProps {
  variant?: BrandLoaderVariant
  message?: string
  subMessage?: string
  className?: string
  inverted?: boolean
}

function BrandLogoMark({
  size,
  ringPadding = 5,
}: {
  size: number
  ringPadding?: number
}) {
  const outerSize = size + ringPadding * 2 + 8

  return (
    <span
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: outerSize, height: outerSize }}
      aria-hidden="true"
    >
      {/* Soft brand glow */}
      <span
        className="absolute inset-0 rounded-full opacity-35 blur-md pointer-events-none"
        style={{
          background:
            'radial-gradient(circle, rgba(0,168,120,0.35) 0%, rgba(23,47,85,0.18) 65%, transparent 100%)',
        }}
      />

      {/* Animated gradient ring (navy -> teal -> green) */}
      <span
        className="brand-loader-ring absolute inset-0 rounded-full p-[2.5px]"
        style={{
          background:
            'conic-gradient(from 0deg, #172F55 0deg, #00A897 120deg, #00A878 210deg, rgba(226,232,240,0.35) 280deg, #172F55 360deg)',
          WebkitMask:
            'radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px))',
          mask: 'radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px))',
        }}
      />

      {/* Crisp white inner medallion holding the original logo */}
      <span
        className="brand-loader-logo relative z-10 rounded-full bg-white shadow-sm border border-[#E2E8F0]/80 flex items-center justify-center overflow-hidden"
        style={{ width: size + ringPadding, height: size + ringPadding }}
      >
        <img
          src="/logo.png"
          alt="SY Financial Services"
          width={size}
          height={size}
          className="object-contain select-none"
          style={{ width: size, height: size }}
        />
      </span>
    </span>
  )
}

function BrandDots({ inverted = false }: { inverted?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5" aria-hidden="true">
      <span
        className={`brand-loader-dot h-1.5 w-1.5 rounded-full ${
          inverted ? 'bg-white' : 'bg-[#172F55]'
        }`}
        style={{ animationDelay: '0ms' }}
      />
      <span
        className={`brand-loader-dot h-1.5 w-1.5 rounded-full ${
          inverted ? 'bg-white/90' : 'bg-[#00A897]'
        }`}
        style={{ animationDelay: '180ms' }}
      />
      <span
        className={`brand-loader-dot h-1.5 w-1.5 rounded-full ${
          inverted ? 'bg-white/80' : 'bg-[#00A878]'
        }`}
        style={{ animationDelay: '360ms' }}
      />
    </span>
  )
}

export default function BrandLoader({
  variant = 'section',
  message,
  subMessage,
  className = '',
  inverted = false,
}: BrandLoaderProps) {
  if (variant === 'fullscreen') {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`min-h-screen w-full flex items-center justify-center p-6 bg-gradient-to-br from-[#F8FAFD] via-[#FFFFFF] to-[#EFFAF6] ${className}`}
      >
        <div className="animate-fade-up flex flex-col items-center text-center max-w-sm w-full px-8 py-10 rounded-3xl bg-white/90 backdrop-blur-sm border border-[#E2E8F0] shadow-[0_20px_50px_rgba(23,47,85,0.08)]">
          <BrandLogoMark size={52} ringPadding={14} />

          <div className="mt-5 flex flex-col items-center gap-2">
            <BrandDots />
            <p className="mt-1 text-base sm:text-[17px] font-bold tracking-tight text-[#14243A] m-0">
              {message || 'Preparing your workspace...'}
            </p>
            {subMessage ? (
              <p className="text-xs sm:text-sm text-[#64748B] m-0 leading-relaxed">
                {subMessage}
              </p>
            ) : (
              <p className="text-xs font-medium tracking-wide uppercase text-[#00A878] m-0">
                SY Financial Services
              </p>
            )}
          </div>
        </div>
      </div>
    )
  }

  if (variant === 'inline') {
    return (
      <span
        role="status"
        aria-live="polite"
        className={`inline-flex items-center gap-2 ${className}`}
      >
        <span className="relative inline-flex items-center justify-center h-5 w-5 shrink-0">
          <span
            className="brand-loader-ring absolute inset-0 rounded-full"
            style={{
              background: inverted
                ? 'conic-gradient(from 0deg, rgba(255,255,255,0.95) 0deg, rgba(255,255,255,0.2) 260deg, rgba(255,255,255,0.95) 360deg)'
                : 'conic-gradient(from 0deg, #172F55 0deg, #00A897 140deg, #00A878 230deg, rgba(226,232,240,0.4) 300deg, #172F55 360deg)',
              WebkitMask:
                'radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 1.5px))',
              mask: 'radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 1.5px))',
            }}
          />
          <span className="h-3.5 w-3.5 rounded-full bg-white flex items-center justify-center overflow-hidden">
            <img
              src="/logo.png"
              alt=""
              width={12}
              height={12}
              className="h-3 w-3 object-contain select-none"
            />
          </span>
        </span>
        {message && <span>{message}</span>}
      </span>
    )
  }

  if (variant === 'compact') {
    return (
      <span
        role="status"
        aria-live="polite"
        className={`inline-flex items-center justify-center gap-2 ${className}`}
      >
        <BrandLogoMark size={18} ringPadding={4} />
        {message && (
          <span className="text-xs sm:text-sm font-medium text-[#475569]">{message}</span>
        )}
      </span>
    )
  }

  // Default: 'section'
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center text-center py-10 px-4 gap-3.5 ${className}`}
    >
      <BrandLogoMark size={38} ringPadding={10} />
      <div className="flex flex-col items-center gap-1.5">
        <BrandDots />
        {message && (
          <p className="text-sm font-semibold text-[#14243A] m-0 mt-0.5">{message}</p>
        )}
        {subMessage && (
          <p className="text-xs text-[#64748B] m-0">{subMessage}</p>
        )}
      </div>
    </div>
  )
}

export function BrandTableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3 p-5" aria-hidden="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-12 w-full rounded-xl bg-gradient-to-r from-[#F1F5F9] via-[#F8FAFC] to-[#EFFAF6] animate-pulse border border-[#E2E8F0]/60"
        />
      ))}
    </div>
  )
}

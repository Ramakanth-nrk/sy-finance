import { DM_Sans } from 'next/font/google'
import type { Metadata, Viewport } from 'next'
import PublicShell from '@/components/PublicShell'
import './globals.css'

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-dm-sans',
})

export const metadata: Metadata = {
  title: {
    default: 'SY Financial Services | We See You Grow',
    template: '%s | SY Financial Services',
  },
  description:
    'SY Financial Services provides loan assistance, CIBIL report guidance, insurance enquiries and financial consultation through personalised advisor support.',
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    title: 'SY Financial Services | We See You Grow',
    description:
      'SY Financial Services provides loan assistance, CIBIL report guidance, insurance enquiries and financial consultation through personalised advisor support.',
    type: 'website',
    siteName: 'SY Financial Services',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'SY Financial Services — We See You Grow',
      },
    ],
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#292A87',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} bg-background`}
    >
      <body className="antialiased">
        <PublicShell>{children}</PublicShell>
      </body>
    </html>
  )
}

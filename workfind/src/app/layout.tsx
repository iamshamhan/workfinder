import type { Metadata, Viewport } from 'next'
import { Hanken_Grotesk, Stick_No_Bills } from 'next/font/google'
import './globals.css'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import { AuthProvider } from '@/lib/auth/context'

const bodyFont = Hanken_Grotesk({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
})

// Drawn in Sri Lanka from the lettering on local street signs.
const signFont = Stick_No_Bills({
  subsets: ['latin', 'sinhala'],
  variable: '--font-sign',
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title: {
    default: 'WorkFind - Find Trusted Service Providers in Sri Lanka',
    template: '%s | WorkFind',
  },
  description:
    'Discover trusted professionals, skilled workers and service providers near you. Electricians, plumbers, cleaners, contractors and more.',
  keywords: [
    'service providers',
    'Sri Lanka',
    'electricians',
    'plumbers',
    'cleaners',
    'contractors',
    'freelancers',
    'handyman',
    'home services',
    'professional services',
  ],
  authors: [{ name: 'WorkFind' }],
  creator: 'WorkFind',
  publisher: 'WorkFind',
  robots: 'index, follow',
  openGraph: {
    type: 'website',
    locale: 'en_LK',
    url: 'https://workfind.lk',
    siteName: 'WorkFind',
    title: 'WorkFind - Find Trusted Service Providers in Sri Lanka',
    description:
      'Discover trusted professionals, skilled workers and service providers near you.',
  },
  twitter: {
    card: 'summary',
    title: 'WorkFind - Find Trusted Service Providers in Sri Lanka',
    description:
      'Discover trusted professionals, skilled workers and service providers near you.',
  },
}

export const viewport: Viewport = {
  themeColor: '#f8b91f',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${bodyFont.variable} ${signFont.variable}`}>
      <body className="min-h-full flex flex-col bg-white text-secondary-900">
        <AuthProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
        </AuthProvider>
      </body>
    </html>
  )
}
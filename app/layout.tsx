import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { DemoBoot } from '@/components/demo-boot'
import { LanguageAndA11yProvider } from '@/components/one-manulife/LanguageAndA11yProvider'
import './globals.css'

export const metadata: Metadata = {
  title: 'Manulife Wealth Advisory | Hong Kong',
  description: 'An illustrative wealth and insurance advisory experience for Hong Kong.',
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#282B3E',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <LanguageAndA11yProvider>
          <DemoBoot fallbackDefault={process.env['NEXT_PUBLIC_' + 'DEFAULT_FALLBACK_MODE'] === 'true'} />
          {children}
          {process.env.NODE_ENV === 'production' && Boolean(process.env.VERCEL) && <Analytics />}
        </LanguageAndA11yProvider>
      </body>
    </html>
  )
}

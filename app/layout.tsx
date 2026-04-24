import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Pilot Safety Training',
  description: 'Pilot Flying J Construction Safety Training Program',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="bg-gray-50 min-h-screen">
        {children}
        <footer className="mt-8 pb-6 text-center text-sm text-gray-400">
          <a href="/privacy" className="hover:text-gray-600 mx-3 underline">Privacy Policy</a>
          <span>·</span>
          <a href="/tos" className="hover:text-gray-600 mx-3 underline">Terms of Service</a>
        </footer>
      </body>
    </html>
  )
}

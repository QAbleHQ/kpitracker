import { Inter } from 'next/font/google'
import './globals.css'
import RouteProgress from './route-progress.jsx'

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
})

export const metadata = {
  title: 'KPI Progress Manager',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <RouteProgress />
        {children}
      </body>
    </html>
  )
}

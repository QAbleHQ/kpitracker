import './globals.css'
import RouteProgress from './route-progress.jsx'

export const metadata = {
  title: 'KPI Progress Manager',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <RouteProgress />
        {children}
      </body>
    </html>
  )
}

import './globals.css'

export const metadata = {
  title: 'KPI Progress Manager',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}

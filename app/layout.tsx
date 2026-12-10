import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Dat Publication — Studio Publikasi Statistik',
  description:
    'Susun, validasi, dan ekspor publikasi statistik kecamatan dengan template halaman dan data dari database.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  )
}

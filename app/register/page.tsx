import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import RegisterForm from '@/components/RegisterForm'
import { getSession } from '@/lib/auth'
import { registrationEnabled } from '@/lib/users'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Daftar — Dat Publication' }

export default async function RegisterPage() {
  const session = await getSession()
  if (session) redirect('/studio')

  return (
    <main className="page container" style={{ display: 'grid', placeItems: 'center' }}>
      <Suspense fallback={<div className="card">Memuat…</div>}>
        {registrationEnabled() ? (
          <RegisterForm />
        ) : (
          <div className="card" style={{ maxWidth: 420 }}>
            <h1 style={{ marginTop: 0 }}>Pendaftaran ditutup</h1>
            <p className="muted">
              Pendaftaran akun baru sedang dinonaktifkan. Hubungi admin untuk dibuatkan akun.
            </p>
            <Link className="btn secondary" href="/login">
              Kembali ke halaman masuk
            </Link>
          </div>
        )}
      </Suspense>
    </main>
  )
}

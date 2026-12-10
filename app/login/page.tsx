import { Suspense } from 'react'
import LoginForm from '@/components/LoginForm'

export const metadata = { title: 'Masuk — Dat Publication' }

export default function LoginPage() {
  return (
    <main className="page container" style={{ display: 'grid', placeItems: 'center' }}>
      <Suspense fallback={<div className="card">Memuat…</div>}>
        <LoginForm />
      </Suspense>
    </main>
  )
}

'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

type FieldErrors = Record<string, string[] | undefined>

export default function RegisterForm() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [pending, setPending] = useState(false)

  function fieldError(name: string) {
    const messages = fieldErrors[name]
    return messages && messages.length > 0 ? messages[0] : null
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError(null)
    setFieldErrors({})
    const data = Object.fromEntries(new FormData(event.currentTarget).entries())
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (!response.ok) {
        const body = await response.json().catch(() => ({}))
        setError(body.error ?? 'Pendaftaran gagal')
        setFieldErrors((body.issues?.fieldErrors ?? {}) as FieldErrors)
        return
      }
      router.replace('/studio')
      router.refresh()
    } catch {
      setError('Tidak dapat menghubungi server')
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="card" style={{ maxWidth: 420 }} noValidate>
      <h1 style={{ marginTop: 0 }}>Daftar Akun</h1>
      <p className="muted">
        Buat akun staf. Akun baru mendapat akses lihat saja; admin dapat menaikkan peran Anda.
      </p>
      <div className="field">
        <label htmlFor="name">Nama lengkap</label>
        <input
          id="name"
          name="name"
          type="text"
          autoComplete="name"
          minLength={2}
          maxLength={160}
          aria-invalid={fieldError('name') ? true : undefined}
          required
        />
        {fieldError('name') ? <span className="error">{fieldError('name')}</span> : null}
      </div>
      <div className="field">
        <label htmlFor="email">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          maxLength={255}
          aria-invalid={fieldError('email') ? true : undefined}
          required
        />
        {fieldError('email') ? <span className="error">{fieldError('email')}</span> : null}
      </div>
      <div className="field">
        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          aria-invalid={fieldError('password') ? true : undefined}
          required
        />
        {fieldError('password') ? <span className="error">{fieldError('password')}</span> : null}
      </div>
      <div className="field">
        <label htmlFor="confirmPassword">Konfirmasi password</label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          aria-invalid={fieldError('confirmPassword') ? true : undefined}
          required
        />
        {fieldError('confirmPassword') ? (
          <span className="error">{fieldError('confirmPassword')}</span>
        ) : null}
      </div>
      {error ? <p className="error">{error}</p> : null}
      <button className="btn" type="submit" disabled={pending}>
        {pending ? 'Memproses…' : 'Daftar'}
      </button>
      <p className="muted" style={{ marginBottom: 0 }}>
        Sudah punya akun? <Link href="/login">Masuk</Link>
      </p>
    </form>
  )
}

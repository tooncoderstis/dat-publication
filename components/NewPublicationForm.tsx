'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function NewPublicationForm() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError(null)
    const data = Object.fromEntries(new FormData(event.currentTarget).entries())
    try {
      const response = await fetch('/api/studio/publications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (!response.ok) {
        const body = await response.json().catch(() => ({}))
        setError(body.error ?? 'Gagal membuat publikasi')
        return
      }
      const body = await response.json()
      router.push(`/studio/${body.publication.id}`)
      router.refresh()
    } catch {
      setError('Tidak dapat menghubungi server')
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="card" onSubmit={onSubmit}>
      <h2>Publikasi baru</h2>
      <div className="grid two">
        <div className="field">
          <label htmlFor="regionCode">Kode kecamatan</label>
          <input id="regionCode" name="regionCode" defaultValue="1709030" required />
        </div>
        <div className="field">
          <label htmlFor="regionName">Nama kecamatan</label>
          <input id="regionName" name="regionName" defaultValue="Taba Penanjung" required />
        </div>
        <div className="field">
          <label htmlFor="year">Tahun data</label>
          <input id="year" name="year" type="number" defaultValue={2025} required />
        </div>
        <div className="field">
          <label htmlFor="edition">Edisi</label>
          <input id="edition" name="edition" type="number" defaultValue={2026} required />
        </div>
      </div>
      <div className="field">
        <label htmlFor="title">Judul publikasi</label>
        <input
          id="title"
          name="title"
          defaultValue="Kecamatan Taba Penanjung Dalam Angka 2026"
          required
        />
      </div>
      {error ? <p className="error">{error}</p> : null}
      <button className="btn" type="submit" disabled={pending}>
        {pending ? 'Menyimpan…' : 'Buat publikasi'}
      </button>
    </form>
  )
}

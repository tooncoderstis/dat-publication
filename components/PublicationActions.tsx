'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function PublicationActions({
  publicationId,
  status,
}: {
  publicationId: string
  status: 'draft' | 'published'
}) {
  const router = useRouter()
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<string | null>(null)

  async function run(action: 'export' | 'publish' | 'unpublish') {
    setPending(action)
    setError(null)
    setMessage(null)
    try {
      const response =
        action === 'export'
          ? await fetch(`/api/studio/publications/${publicationId}/export`, { method: 'POST' })
          : await fetch(`/api/studio/publications/${publicationId}/publish`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ status: action === 'publish' ? 'published' : 'draft' }),
            })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        setError(body.error ?? 'Aksi gagal')
        return
      }
      setMessage(
        action === 'export'
          ? 'Job ekspor masuk antrean. Pantau status di halaman ini.'
          : action === 'publish'
            ? 'Publikasi diterbitkan.'
            : 'Publikasi dikembalikan ke draf.',
      )
      router.refresh()
    } catch {
      setError('Tidak dapat menghubungi server')
    } finally {
      setPending(null)
    }
  }

  return (
    <div>
      <div className="actions">
        <button className="btn" onClick={() => run('export')} disabled={pending !== null}>
          {pending === 'export' ? 'Mengantrekan…' : 'Ekspor PDF'}
        </button>
        {status === 'draft' ? (
          <button className="btn secondary" onClick={() => run('publish')} disabled={pending !== null}>
            Terbitkan
          </button>
        ) : (
          <button className="btn secondary" onClick={() => run('unpublish')} disabled={pending !== null}>
            Jadikan Draf
          </button>
        )}
      </div>
      {message ? <p className="badge ok" style={{ marginTop: 12 }}>{message}</p> : null}
      {error ? <p className="error">{error}</p> : null}
    </div>
  )
}

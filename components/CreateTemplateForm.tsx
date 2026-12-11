'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function CreateTemplateForm({ publicationId }: { publicationId: string }) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function save() {
    setError(null)
    setStatus(null)
    setSaving(true)
    try {
      const response = await fetch('/api/studio/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          publicationId,
          name: name.trim() || 'Template baru',
          config: { width: 419.64, height: 595.32, blocks: [] },
        }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        setError(body.error ?? 'Gagal membuat template')
        return
      }
      setName('')
      setStatus('Template dibuat')
      router.refresh()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{ marginTop: 16 }}>
      <div className="field">
        <label htmlFor="template-name">Nama template</label>
        <input
          id="template-name"
          value={name}
          placeholder="mis. Halaman tabel BPS"
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <button className="btn" type="button" onClick={save} disabled={saving}>
        {saving ? 'Menyimpan…' : 'Buat template'}
      </button>
      {status ? <span className="badge ok" style={{ marginLeft: 10 }}>{status}</span> : null}
      {error ? <p className="error">{error}</p> : null}
    </div>
  )
}

'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

type Block = {
  id: string
  type: 'text' | 'image' | 'table' | 'placeholder'
  position: number
  props: Record<string, unknown>
}

type Asset = { id: string; key: string; url: string | null }

export default function PageCanvas({
  pageId,
  publicationId,
  initialTitle,
  initialConfig,
  initialBackgroundAssetId,
  blocks,
  assets,
  inheritedBackground,
  inheritedBlocks,
}: {
  pageId: string
  publicationId: string
  initialTitle: string
  initialConfig: Record<string, unknown>
  initialBackgroundAssetId: string | null
  blocks: Block[]
  assets: Asset[]
  inheritedBackground?: { assetUrl: string | null; color: string | null; origin: string } | null
  inheritedBlocks?: { id: string; type: string; origin: string; props: Record<string, unknown> }[]
}) {
  const router = useRouter()
  const [title, setTitle] = useState(initialTitle)
  const [background, setBackground] = useState(
    typeof initialConfig.background === 'string'
      ? initialConfig.background
      : (inheritedBackground?.color ?? '#ffffff'),
  )
  const [backgroundAssetId, setBackgroundAssetId] = useState<string | null>(
    initialBackgroundAssetId,
  )
  const [items, setItems] = useState(blocks)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)

  const bgAsset = assets.find((asset) => asset.id === backgroundAssetId)
  const inheritedBgUrl = inheritedBackground?.assetUrl ?? null

  async function save() {
    setError(null)
    setStatus(null)
    const response = await fetch(`/api/studio/pages/${pageId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        backgroundAssetId,
        config: { background },
      }),
    })
    if (!response.ok) {
      const body = await response.json().catch(() => ({}))
      setError(body.error ?? 'Gagal menyimpan')
      return
    }
    setStatus('Halaman disimpan')
    router.refresh()
  }

  async function addText() {
    setError(null)
    const response = await fetch(`/api/studio/pages/${pageId}/blocks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'text',
        position: items.length,
        props: { text: 'Teks baru', x: 40, y: 40, width: 240, size: 12 },
      }),
    })
    const body = await response.json().catch(() => ({}))
    if (!response.ok) {
      setError(body.error ?? 'Gagal menambah blok')
      return
    }
    setItems((current) => [...current, body.block])
  }

  async function upload(file: File) {
    setUploading(true)
    setError(null)
    try {
      const presign = await fetch('/api/studio/assets/presign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type,
          publicationId,
          size: file.size,
        }),
      })
      const info = await presign.json()
      if (!presign.ok) throw new Error(info.error ?? 'Gagal presign')
      const put = await fetch(info.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type },
        body: file,
      })
      if (!put.ok) throw new Error('Upload ke S3 gagal')
      setBackgroundAssetId(info.assetId)
      setStatus('Gambar terunggah; klik Simpan untuk menerapkan')
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Upload gagal')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="canvas-shell">
      <aside className="card">
        <h2>Properti halaman</h2>
        <div className="field">
          <label htmlFor="title">Judul halaman</label>
          <input id="title" value={title} onChange={(event) => setTitle(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="background">Warna background</label>
          <input
            id="background"
            type="color"
            value={background}
            onChange={(event) => setBackground(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="image">Gambar background</label>
          <input
            id="image"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void upload(file)
            }}
          />
          <span className="muted" style={{ fontSize: 12 }}>
            {uploading ? 'Mengunggah…' : bgAsset ? 'Gambar terpasang' : 'Belum ada gambar'}
          </span>
        </div>
        <div className="actions">
          <button className="btn" onClick={save} type="button">
            Simpan
          </button>
          <button className="btn secondary" onClick={addText} type="button">
            Tambah teks
          </button>
          {backgroundAssetId ? (
            <button
              className="btn secondary"
              type="button"
              onClick={() => setBackgroundAssetId(null)}
            >
              Hapus gambar
            </button>
          ) : null}
        </div>
        {status ? <p className="badge ok" style={{ marginTop: 12 }}>{status}</p> : null}
        {error ? <p className="error">{error}</p> : null}

        <h3 style={{ marginTop: 24 }}>Blok ({items.length})</h3>
        <ul className="page-list">
          {items.map((block) => (
            <li key={block.id}>
              <span>{block.type}</span>
              <span className="muted" style={{ fontSize: 12 }}>
                #{block.position + 1}
              </span>
            </li>
          ))}
        </ul>
      </aside>

      <div className="canvas-stage">
        <div
          className="canvas-page"
          style={{
            backgroundColor: background,
            backgroundImage:
              bgAsset?.url ?? (backgroundAssetId ? undefined : inheritedBgUrl)
                ? `url(${bgAsset?.url ?? inheritedBgUrl})`
                : undefined,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          {(inheritedBlocks ?? []).map((block) => {
            const props = block.props as {
              text?: string
              slot?: string
              x?: number
              y?: number
              width?: number
              size?: number
            }
            return (
              <div
                key={block.id}
                className="canvas-block"
                style={{
                  left: `${props.x ?? 40}pt`,
                  top: `${props.y ?? 40}pt`,
                  width: `${props.width ?? 240}pt`,
                  fontSize: `${props.size ?? 12}pt`,
                  opacity: 0.55,
                  border: '1px dashed #999',
                }}
                title={`warisan dari ${block.origin}`}
              >
                {block.type === 'placeholder'
                  ? `[slot: ${props.slot ?? ''}]`
                  : (props.text ?? block.type)}
              </div>
            )
          })}
          {items.map((block) => {
            const props = block.props as {
              text?: string
              x?: number
              y?: number
              width?: number
              size?: number
            }
            return (
              <div
                key={block.id}
                className="canvas-block"
                style={{
                  left: `${props.x ?? 40}pt`,
                  top: `${props.y ?? 40}pt`,
                  width: `${props.width ?? 240}pt`,
                  fontSize: `${props.size ?? 12}pt`,
                }}
              >
                {props.text ?? block.type}
              </div>
            )
          })}
        </div>
        <p className="muted" style={{ textAlign: 'center', marginTop: 12 }}>
          Kanvas A5 · 419,64 × 595,32 pt
        </p>
      </div>
    </div>
  )
}

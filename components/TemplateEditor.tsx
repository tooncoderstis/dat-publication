'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

type Asset = { id: string; key: string; url: string | null }
type TemplateBlock = {
  id: string
  type: 'text' | 'image' | 'table' | 'placeholder'
  position: number
  props: Record<string, unknown>
}

function readBlocks(config: Record<string, unknown>): TemplateBlock[] {
  if (!Array.isArray(config.blocks)) return []
  return config.blocks
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item, index) => ({
      id: typeof item.id === 'string' ? item.id : crypto.randomUUID(),
      type: (item.type as TemplateBlock['type']) ?? 'text',
      position: typeof item.position === 'number' ? item.position : index,
      props: (item.props as Record<string, unknown>) ?? {},
    }))
}

function numberProp(props: Record<string, unknown>, key: string, fallback: number) {
  return typeof props[key] === 'number' ? (props[key] as number) : fallback
}

export default function TemplateEditor({
  publicationId,
  templateId,
  initialName,
  initialBackgroundAssetId,
  initialConfig,
  assets,
}: {
  publicationId: string
  templateId: string
  initialName: string
  initialBackgroundAssetId: string | null
  initialConfig: Record<string, unknown>
  assets: Asset[]
}) {
  const router = useRouter()
  const [name, setName] = useState(initialName)
  const [background, setBackground] = useState(
    typeof initialConfig.background === 'string' ? initialConfig.background : '#ffffff',
  )
  const [backgroundAssetId, setBackgroundAssetId] = useState<string | null>(
    initialBackgroundAssetId,
  )
  const [blocks, setBlocks] = useState<TemplateBlock[]>(readBlocks(initialConfig))
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)

  const bgAsset = assets.find((asset) => asset.id === backgroundAssetId)

  function patchBlock(id: string, patch: Partial<TemplateBlock> & { props?: Record<string, unknown> }) {
    setBlocks((current) =>
      current.map((block) =>
        block.id === id
          ? { ...block, ...patch, props: patch.props ? { ...block.props, ...patch.props } : block.props }
          : block,
      ),
    )
  }

  function addBlock(type: TemplateBlock['type']) {
    const position = blocks.length
    const props =
      type === 'placeholder'
        ? { slot: `slot-${position + 1}`, x: 40, y: 40, width: 300, size: 12 }
        : { text: 'Teks template', x: 40, y: 40, width: 300, size: 12 }
    setBlocks((current) => [
      ...current,
      { id: crypto.randomUUID(), type, position, props },
    ])
  }

  function removeBlock(id: string) {
    setBlocks((current) => current.filter((block) => block.id !== id))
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
      const put = await fetch(info.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file })
      if (!put.ok) throw new Error('Upload ke S3 gagal')
      setBackgroundAssetId(info.assetId)
      setStatus('Gambar terunggah; klik Simpan')
      router.refresh()
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Upload gagal')
    } finally {
      setUploading(false)
    }
  }

  async function save() {
    setError(null)
    setStatus(null)
    const response = await fetch(`/api/studio/templates/${templateId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        backgroundAssetId,
        config: {
          background,
          blocks: blocks.map((block, index) => ({
            id: block.id,
            type: block.type,
            position: index,
            props: block.props,
          })),
        },
      }),
    })
    const body = await response.json().catch(() => ({}))
    if (!response.ok) {
      setError(body.error ?? 'Gagal menyimpan template')
      return
    }
    setStatus('Template disimpan')
    router.refresh()
  }

  return (
    <div className="canvas-shell">
      <aside className="card">
        <h2>Properti template</h2>
        <div className="field">
          <label htmlFor="name">Nama template</label>
          <input id="name" value={name} onChange={(event) => setName(event.target.value)} />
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
          <button className="btn" type="button" onClick={save}>
            Simpan template
          </button>
          <button className="btn secondary" type="button" onClick={() => addBlock('text')}>
            Tambah teks
          </button>
          <button className="btn secondary" type="button" onClick={() => addBlock('placeholder')}>
            Tambah slot
          </button>
        </div>
        {status ? <p className="badge ok" style={{ marginTop: 12 }}>{status}</p> : null}
        {error ? <p className="error">{error}</p> : null}

        <h3 style={{ marginTop: 24 }}>Blok ({blocks.length})</h3>
        {blocks.length === 0 ? <p className="muted">Belum ada blok template.</p> : null}
        {blocks.map((block) => (
          <div key={block.id} className="card" style={{ marginBottom: 10, padding: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <strong>{block.type === 'placeholder' ? 'Slot isian' : 'Teks'}</strong>
              <button className="btn secondary" type="button" onClick={() => removeBlock(block.id)}>
                Hapus
              </button>
            </div>
            {block.type === 'placeholder' ? (
              <div className="field">
                <label htmlFor={`slot-${block.id}`}>Nama slot</label>
                <input
                  id={`slot-${block.id}`}
                  value={String(block.props.slot ?? '')}
                  onChange={(event) => patchBlock(block.id, { props: { slot: event.target.value } })}
                />
              </div>
            ) : (
              <div className="field">
                <label htmlFor={`text-${block.id}`}>Teks</label>
                <input
                  id={`text-${block.id}`}
                  value={String(block.props.text ?? '')}
                  onChange={(event) => patchBlock(block.id, { props: { text: event.target.value } })}
                />
              </div>
            )}
            <div style={{ display: 'flex', gap: 8 }}>
              <label className="field" style={{ flex: 1 }}>
                <span style={{ fontSize: 12 }}>X</span>
                <input
                  type="number"
                  value={numberProp(block.props, 'x', 40)}
                  onChange={(event) =>
                    patchBlock(block.id, { props: { x: Number(event.target.value) } })
                  }
                />
              </label>
              <label className="field" style={{ flex: 1 }}>
                <span style={{ fontSize: 12 }}>Y</span>
                <input
                  type="number"
                  value={numberProp(block.props, 'y', 40)}
                  onChange={(event) =>
                    patchBlock(block.id, { props: { y: Number(event.target.value) } })
                  }
                />
              </label>
              <label className="field" style={{ flex: 1 }}>
                <span style={{ fontSize: 12 }}>Lebar</span>
                <input
                  type="number"
                  value={numberProp(block.props, 'width', 300)}
                  onChange={(event) =>
                    patchBlock(block.id, { props: { width: Number(event.target.value) } })
                  }
                />
              </label>
              <label className="field" style={{ flex: 1 }}>
                <span style={{ fontSize: 12 }}>Ukuran</span>
                <input
                  type="number"
                  value={numberProp(block.props, 'size', 12)}
                  onChange={(event) =>
                    patchBlock(block.id, { props: { size: Number(event.target.value) } })
                  }
                />
              </label>
            </div>
          </div>
        ))}
      </aside>

      <div className="canvas-stage">
        <div
          className="canvas-page"
          style={{
            backgroundColor: background,
            backgroundImage: bgAsset?.url ? `url(${bgAsset.url})` : undefined,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          {blocks.map((block) => (
            <div
              key={block.id}
              className="canvas-block"
              style={{
                left: `${numberProp(block.props, 'x', 40)}pt`,
                top: `${numberProp(block.props, 'y', 40)}pt`,
                width: `${numberProp(block.props, 'width', 300)}pt`,
                fontSize: `${numberProp(block.props, 'size', 12)}pt`,
                border: block.type === 'placeholder' ? '1px dashed #999' : undefined,
                opacity: block.type === 'placeholder' ? 0.7 : 1,
              }}
            >
              {block.type === 'placeholder'
                ? `[slot: ${String(block.props.slot ?? '')}]`
                : String(block.props.text ?? '')}
            </div>
          ))}
        </div>
        <p className="muted" style={{ textAlign: 'center', marginTop: 12 }}>
          Pratinjau template A5 · halaman anak mewarisi isi ini
        </p>
      </div>
    </div>
  )
}

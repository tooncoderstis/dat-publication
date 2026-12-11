'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

type PageItem = {
  id: string
  position: number
  title: string
  kind: string
  parentId: string | null
  templateId: string | null
}
type TemplateItem = { id: string; name: string }

export default function PageTree({
  publicationId,
  pages,
  templates,
}: {
  publicationId: string
  pages: PageItem[]
  templates: TemplateItem[]
}) {
  const router = useRouter()
  const [items, setItems] = useState(pages)
  const [dragging, setDragging] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function persistOrder(next: PageItem[]) {
    const previous = items
    setItems(next)
    setError(null)
    const response = await fetch(`/api/studio/publications/${publicationId}/pages/reorder`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: next.map((item) => item.id) }),
    })
    if (!response.ok) {
      const body = await response.json().catch(() => ({}))
      setItems(previous)
      setError(body.error ?? 'Gagal menyimpan urutan')
      return
    }
    setStatus('Urutan tersimpan')
    router.refresh()
  }

  function onDrop(targetId: string) {
    if (!dragging || dragging === targetId) return
    const from = items.findIndex((item) => item.id === dragging)
    const to = items.findIndex((item) => item.id === targetId)
    if (from < 0 || to < 0) return
    const next = [...items]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    setDragging(null)
    void persistOrder(next)
  }

  async function updatePage(id: string, patch: Partial<Pick<PageItem, 'parentId' | 'templateId'>>) {
    setError(null)
    const response = await fetch(`/api/studio/pages/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    })
    const body = await response.json().catch(() => ({}))
    if (!response.ok) {
      setError(body.error ?? 'Gagal menyimpan halaman')
      return
    }
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, ...body.page } : item)),
    )
    setStatus('Halaman diperbarui')
    router.refresh()
  }

  function childrenOf(parentId: string | null) {
    return items.filter((item) => item.parentId === parentId)
  }

  function renderLevel(parentId: string | null, depth = 0) {
    return childrenOf(parentId).map((item) => (
      <div key={item.id}>
        <div
          className="card"
          draggable
          onDragStart={() => setDragging(item.id)}
          onDragOver={(event) => event.preventDefault()}
          onDrop={() => onDrop(item.id)}
          style={{
            display: 'grid',
            gridTemplateColumns: 'auto 1fr auto auto',
            gap: 10,
            alignItems: 'center',
            marginLeft: depth * 18,
            padding: 12,
            cursor: 'grab',
            opacity: dragging === item.id ? 0.5 : 1,
          }}
        >
          <span aria-hidden className="muted">⋮⋮</span>
          <Link href={`/studio/${publicationId}/pages/${item.id}`}>
            {item.position}. {item.title || item.kind}
          </Link>
          <select
            aria-label={`Template halaman ${item.position}`}
            value={item.templateId ?? ''}
            onChange={(event) => void updatePage(item.id, { templateId: event.target.value || null })}
            onClick={(event) => event.stopPropagation()}
          >
            <option value="">Tanpa template</option>
            {templates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name}
              </option>
            ))}
          </select>
          <select
            aria-label={`Induk halaman ${item.position}`}
            value={item.parentId ?? ''}
            onChange={(event) => void updatePage(item.id, { parentId: event.target.value || null })}
            onClick={(event) => event.stopPropagation()}
          >
            <option value="">Tanpa induk</option>
            {items
              .filter((candidate) => candidate.id !== item.id)
              .map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  Induk: {candidate.position}. {candidate.title || candidate.kind}
                </option>
              ))}
          </select>
        </div>
        {renderLevel(item.id, depth + 1)}
      </div>
    ))
  }

  return (
    <div>
      {status ? <p className="badge ok">{status}</p> : null}
      {error ? <p className="error">{error}</p> : null}
      <p className="muted">Seret kartu untuk mengubah urutan. Perubahan induk/template langsung disimpan.</p>
      {renderLevel(null)}
      {items.some((item) => item.parentId && !items.some((parent) => parent.id === item.parentId)) ? (
        <p className="muted">Ada halaman dengan induk yang tidak lagi tersedia; atur ulang induknya.</p>
      ) : null}
    </div>
  )
}

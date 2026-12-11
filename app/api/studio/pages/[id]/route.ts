import { NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { db } from '@/db'
import { pageTemplates, pages } from '@/db/schema'
import { getSession } from '@/lib/auth'
import { canEdit } from '@/lib/jwt'
import { pageUpdateSchema } from '@/lib/schemas'

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession()
  if (!session || !canEdit(session.role)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }
  const { id } = await params
  const body = await request.json().catch(() => null)
  const parsed = pageUpdateSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Input tidak valid' }, { status: 400 })
  }

  const [current] = await db.select().from(pages).where(eq(pages.id, id)).limit(1)
  if (!current) return NextResponse.json({ error: 'Halaman tidak ditemukan' }, { status: 404 })

  if (parsed.data.templateId) {
    const [template] = await db
      .select({ id: pageTemplates.id })
      .from(pageTemplates)
      .where(
        and(
          eq(pageTemplates.id, parsed.data.templateId),
          eq(pageTemplates.publicationId, current.publicationId),
        ),
      )
      .limit(1)
    if (!template) {
      return NextResponse.json({ error: 'Template bukan milik publikasi ini' }, { status: 400 })
    }
  }

  if (parsed.data.parentId) {
    if (parsed.data.parentId === id) {
      return NextResponse.json({ error: 'Halaman tidak bisa menjadi induk dirinya sendiri' }, { status: 400 })
    }
    const siblings = await db
      .select({ id: pages.id, parentId: pages.parentId })
      .from(pages)
      .where(eq(pages.publicationId, current.publicationId))
    const byId = new Map(siblings.map((page) => [page.id, page]))
    if (!byId.has(parsed.data.parentId)) {
      return NextResponse.json({ error: 'Halaman induk tidak ditemukan' }, { status: 400 })
    }
    let cursor = byId.get(parsed.data.parentId)
    const seen = new Set<string>([id])
    while (cursor) {
      if (seen.has(cursor.id)) {
        return NextResponse.json({ error: 'Relasi induk membentuk siklus' }, { status: 400 })
      }
      seen.add(cursor.id)
      cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined
    }
  }

  const [page] = await db
    .update(pages)
    .set({
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.backgroundAssetId !== undefined
        ? { backgroundAssetId: parsed.data.backgroundAssetId }
        : {}),
      ...(parsed.data.templateId !== undefined ? { templateId: parsed.data.templateId } : {}),
      ...(parsed.data.parentId !== undefined ? { parentId: parsed.data.parentId } : {}),
      ...(parsed.data.config !== undefined
        ? { config: { ...current.config, ...parsed.data.config } }
        : {}),
    })
    .where(eq(pages.id, id))
    .returning()

  return NextResponse.json({ ok: true, page })
}

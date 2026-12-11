import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { pages } from '@/db/schema'
import { getSession } from '@/lib/auth'
import { canEdit } from '@/lib/jwt'
import { reorderSchema } from '@/lib/schemas'

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession()
  if (!session || !canEdit(session.role)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }

  const { id: publicationId } = await params
  const body = await request.json().catch(() => null)
  const parsed = reorderSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Input tidak valid' }, { status: 400 })
  }

  const ids = parsed.data.ids
  if (new Set(ids).size !== ids.length) {
    return NextResponse.json({ error: 'Daftar halaman mengandung duplikat' }, { status: 400 })
  }

  const rows = await db
    .select({ id: pages.id })
    .from(pages)
    .where(eq(pages.publicationId, publicationId))
  const existing = new Set(rows.map((row) => row.id))
  if (ids.length !== existing.size || ids.some((id) => !existing.has(id))) {
    return NextResponse.json(
      { error: 'Daftar halaman tidak cocok dengan isi publikasi' },
      { status: 400 },
    )
  }

  await db.transaction(async (tx) => {
    // Fase 1: posisi negatif agar tidak melanggar unique (publication_id, position).
    for (let index = 0; index < ids.length; index += 1) {
      await tx.update(pages).set({ position: -(index + 1) }).where(eq(pages.id, ids[index]))
    }
    // Fase 2: posisi final.
    for (let index = 0; index < ids.length; index += 1) {
      await tx.update(pages).set({ position: index + 1 }).where(eq(pages.id, ids[index]))
    }
  })

  return NextResponse.json({ ok: true, count: ids.length })
}

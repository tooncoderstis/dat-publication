import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/db'
import { blocks } from '@/db/schema'
import { getSession } from '@/lib/auth'
import { canEdit } from '@/lib/jwt'

const schema = z.object({
  type: z.enum(['text', 'image', 'table', 'placeholder']).optional(),
  position: z.coerce.number().int().min(0).optional(),
  props: z.record(z.string(), z.unknown()).optional(),
})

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
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Input tidak valid' }, { status: 400 })
  }

  const [block] = await db
    .update(blocks)
    .set({
      ...(parsed.data.type !== undefined ? { type: parsed.data.type } : {}),
      ...(parsed.data.position !== undefined ? { position: parsed.data.position } : {}),
      ...(parsed.data.props !== undefined ? { props: parsed.data.props } : {}),
    })
    .where(eq(blocks.id, id))
    .returning()

  if (!block) return NextResponse.json({ error: 'Blok tidak ditemukan' }, { status: 404 })
  return NextResponse.json({ ok: true, block })
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession()
  if (!session || !canEdit(session.role)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }
  const { id } = await params
  const [block] = await db.delete(blocks).where(eq(blocks.id, id)).returning()
  if (!block) return NextResponse.json({ error: 'Blok tidak ditemukan' }, { status: 404 })
  return NextResponse.json({ ok: true })
}

import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/db'
import { pages } from '@/db/schema'
import { getSession } from '@/lib/auth'
import { canEdit } from '@/lib/jwt'

const schema = z.object({
  title: z.string().max(255).optional(),
  backgroundAssetId: z.string().uuid().nullable().optional(),
  config: z.record(z.string(), z.unknown()).optional(),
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

  const [page] = await db
    .update(pages)
    .set({
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.backgroundAssetId !== undefined
        ? { backgroundAssetId: parsed.data.backgroundAssetId }
        : {}),
      ...(parsed.data.config !== undefined ? { config: parsed.data.config } : {}),
    })
    .where(eq(pages.id, id))
    .returning()

  if (!page) return NextResponse.json({ error: 'Halaman tidak ditemukan' }, { status: 404 })
  return NextResponse.json({ ok: true, page })
}

import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/db'
import { pageTemplates } from '@/db/schema'
import { getSession } from '@/lib/auth'
import { canEdit } from '@/lib/jwt'
import { templateConfigSchema } from '@/lib/schemas'

const schema = z.object({
  name: z.string().min(1).max(160).optional(),
  backgroundAssetId: z.string().uuid().nullable().optional(),
  config: templateConfigSchema.optional(),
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

  const [existing] = await db
    .select()
    .from(pageTemplates)
    .where(eq(pageTemplates.id, id))
    .limit(1)
  if (!existing) return NextResponse.json({ error: 'Template tidak ditemukan' }, { status: 404 })

  const config = parsed.data.config
    ? { ...existing.config, ...parsed.data.config }
    : undefined

  const [template] = await db
    .update(pageTemplates)
    .set({
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.backgroundAssetId !== undefined
        ? { backgroundAssetId: parsed.data.backgroundAssetId }
        : {}),
      ...(config !== undefined ? { config } : {}),
    })
    .where(eq(pageTemplates.id, id))
    .returning()

  return NextResponse.json({ ok: true, template })
}

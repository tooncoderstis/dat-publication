import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/db'
import { pageTemplates, publications } from '@/db/schema'
import { getSession } from '@/lib/auth'
import { canEdit } from '@/lib/jwt'
import { templateConfigSchema } from '@/lib/schemas'

export const dynamic = 'force-dynamic'

const createSchema = z.object({
  publicationId: z.string().uuid(),
  name: z.string().min(1).max(160),
  backgroundAssetId: z.string().uuid().nullable().optional(),
  config: templateConfigSchema.optional(),
})

export async function GET(request: Request) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const publicationId = new URL(request.url).searchParams.get('publicationId')
  if (!publicationId || !z.string().uuid().safeParse(publicationId).success) {
    return NextResponse.json({ error: 'publicationId tidak valid' }, { status: 400 })
  }

  const rows = await db
    .select()
    .from(pageTemplates)
    .where(eq(pageTemplates.publicationId, publicationId))
    .orderBy(pageTemplates.createdAt)

  return NextResponse.json({ templates: rows })
}

export async function POST(request: Request) {
  const session = await getSession()
  if (!session || !canEdit(session.role)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }

  const body = await request.json().catch(() => null)
  const parsed = createSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Input tidak valid' }, { status: 400 })
  }

  const [publication] = await db
    .select({ id: publications.id })
    .from(publications)
    .where(eq(publications.id, parsed.data.publicationId))
    .limit(1)
  if (!publication) return NextResponse.json({ error: 'Publikasi tidak ditemukan' }, { status: 404 })

  const [template] = await db
    .insert(pageTemplates)
    .values({
      publicationId: parsed.data.publicationId,
      name: parsed.data.name,
      backgroundAssetId: parsed.data.backgroundAssetId ?? null,
      config: parsed.data.config ?? {},
    })
    .returning()

  return NextResponse.json({ ok: true, template }, { status: 201 })
}

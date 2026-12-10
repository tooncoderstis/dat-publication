import { NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { db } from '@/db'
import { assets } from '@/db/schema'
import { getSession } from '@/lib/auth'
import { canEdit } from '@/lib/jwt'
import { presignUpload, publicUrl } from '@/lib/s3'

const schema = z.object({
  filename: z.string().min(1).max(200),
  contentType: z.string().regex(/^(image\/(png|jpeg|webp|svg\+xml)|application\/pdf)$/),
  publicationId: z.string().uuid().optional(),
  size: z.coerce.number().int().min(0).max(25 * 1024 * 1024).default(0),
})

export async function POST(request: Request) {
  const session = await getSession()
  if (!session || !canEdit(session.role)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }
  const body = await request.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Input tidak valid', issues: parsed.error.flatten() }, { status: 400 })
  }

  const safe = parsed.data.filename.replace(/[^a-zA-Z0-9._-]/g, '-')
  const scope = parsed.data.publicationId ?? 'shared'
  const key = `publications/${scope}/${randomUUID()}-${safe}`

  const uploadUrl = await presignUpload(key, parsed.data.contentType)
  const [asset] = await db
    .insert(assets)
    .values({
      publicationId: parsed.data.publicationId ?? null,
      key,
      mime: parsed.data.contentType,
      size: parsed.data.size,
    })
    .returning()

  return NextResponse.json({
    ok: true,
    assetId: asset.id,
    key,
    uploadUrl,
    publicUrl: publicUrl(key),
  })
}

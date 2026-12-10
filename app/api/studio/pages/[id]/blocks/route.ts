import { NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/db'
import { blocks } from '@/db/schema'
import { getSession } from '@/lib/auth'
import { canEdit } from '@/lib/jwt'

const schema = z.object({
  type: z.enum(['text', 'image', 'table', 'placeholder']),
  position: z.coerce.number().int().min(0).default(0),
  props: z.record(z.string(), z.unknown()).default({}),
})

export async function POST(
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
    .insert(blocks)
    .values({ pageId: id, type: parsed.data.type, position: parsed.data.position, props: parsed.data.props })
    .returning()

  return NextResponse.json({ ok: true, block }, { status: 201 })
}

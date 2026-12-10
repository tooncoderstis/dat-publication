import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/db'
import { dataSnapshots, publications } from '@/db/schema'
import { getSession } from '@/lib/auth'
import { canEdit } from '@/lib/jwt'
import { requiredTableIds } from '@/lib/required-tables'
import { summarize } from '@/lib/validation'

const schema = z.object({ status: z.enum(['draft', 'published']) })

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
    return NextResponse.json({ error: 'Status tidak valid' }, { status: 400 })
  }

  if (parsed.data.status === 'published') {
    const snapshots = await db
      .select()
      .from(dataSnapshots)
      .where(eq(dataSnapshots.publicationId, id))
    const summary = summarize(
      snapshots.map((snapshot) => ({
        tableId: snapshot.tableId,
        title: snapshot.title,
        rowCount: snapshot.rowCount,
        payload: snapshot.payload,
      })),
      requiredTableIds,
    )
    if (!summary.canExport) {
      return NextResponse.json(
        { error: 'Validasi belum lengkap untuk menerbitkan', summary },
        { status: 409 },
      )
    }
  }

  const [publication] = await db
    .update(publications)
    .set({ status: parsed.data.status, updatedAt: new Date() })
    .where(eq(publications.id, id))
    .returning()

  if (!publication) {
    return NextResponse.json({ error: 'Publikasi tidak ditemukan' }, { status: 404 })
  }
  return NextResponse.json({ ok: true, publication })
}

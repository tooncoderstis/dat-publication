import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { dataSnapshots, exportJobs, publications } from '@/db/schema'
import { getSession } from '@/lib/auth'
import { canEdit } from '@/lib/jwt'
import { enqueueExport } from '@/lib/queue'
import { requiredTableIds } from '@/lib/required-tables'
import { summarize } from '@/lib/validation'

export const dynamic = 'force-dynamic'

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession()
  if (!session || !canEdit(session.role)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }

  const { id } = await params
  const [publication] = await db
    .select()
    .from(publications)
    .where(eq(publications.id, id))
    .limit(1)
  if (!publication) {
    return NextResponse.json({ error: 'Publikasi tidak ditemukan' }, { status: 404 })
  }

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
      {
        error: 'Validasi belum lengkap. Lengkapi tabel yang kosong/kurang sebelum ekspor.',
        summary,
      },
      { status: 409 },
    )
  }

  const [job] = await db
    .insert(exportJobs)
    .values({ publicationId: id, status: 'queued', requestedBy: session.id })
    .returning()

  try {
    await enqueueExport(id, job.id)
  } catch (error) {
    console.error('[export] gagal enqueue', error)
    await db
      .update(exportJobs)
      .set({ status: 'failed', error: 'Gagal masuk antrean', updatedAt: new Date() })
      .where(eq(exportJobs.id, job.id))
    return NextResponse.json({ error: 'Gagal masuk antrean ekspor' }, { status: 500 })
  }

  return NextResponse.json({ ok: true, job }, { status: 202 })
}

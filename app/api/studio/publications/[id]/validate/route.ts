import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { dataSnapshots } from '@/db/schema'
import { getSession } from '@/lib/auth'
import { requiredTableIds } from '@/lib/required-tables'
import { summarize } from '@/lib/validation'

export const dynamic = 'force-dynamic'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const { id } = await params
  const rows = await db
    .select()
    .from(dataSnapshots)
    .where(eq(dataSnapshots.publicationId, id))

  const summary = summarize(
    rows.map((row) => ({
      tableId: row.tableId,
      title: row.title,
      rowCount: row.rowCount,
      payload: row.payload,
    })),
    requiredTableIds,
  )

  return NextResponse.json(summary)
}

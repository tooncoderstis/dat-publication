import { NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { db } from '@/db'
import { publications, regions } from '@/db/schema'
import { getSession } from '@/lib/auth'
import { createPublicationSchema } from '@/lib/publications'
import { canEdit } from '@/lib/jwt'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const session = await getSession()
  if (!session || !canEdit(session.role)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }

  const body = await request.json().catch(() => null)
  const parsed = createPublicationSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Input tidak valid', issues: parsed.error.flatten() },
      { status: 400 },
    )
  }

  const input = parsed.data
  const [region] = await db
    .insert(regions)
    .values({ code: input.regionCode, name: input.regionName })
    .onConflictDoUpdate({ target: regions.code, set: { name: input.regionName } })
    .returning()

  const existing = await db
    .select({ id: publications.id })
    .from(publications)
    .where(
      and(
        eq(publications.regionId, region.id),
        eq(publications.year, input.year),
        eq(publications.edition, input.edition),
      ),
    )
    .limit(1)

  if (existing.length > 0) {
    return NextResponse.json(
      { error: 'Publikasi untuk kecamatan/tahun/edisi tersebut sudah ada' },
      { status: 409 },
    )
  }

  const [publication] = await db
    .insert(publications)
    .values({
      regionId: region.id,
      year: input.year,
      edition: input.edition,
      title: input.title,
      status: 'draft',
      createdBy: session.id,
    })
    .returning()

  return NextResponse.json({ ok: true, publication }, { status: 201 })
}

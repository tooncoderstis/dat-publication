import { NextResponse } from 'next/server'
import { readFile } from 'node:fs/promises'
import { and, desc, eq } from 'drizzle-orm'
import { db } from '@/db'
import { exportJobs, publications, regions } from '@/db/schema'
import { resolveLocalArtifact } from '@/lib/artifact'
import { presignDownload } from '@/lib/s3'

export const dynamic = 'force-dynamic'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ region: string; year: string }> },
) {
  const { region: regionCode, year } = await params
  const numericYear = Number(year)

  const [row] = await db
    .select({ publicationId: publications.id })
    .from(publications)
    .innerJoin(regions, eq(publications.regionId, regions.id))
    .where(
      and(
        eq(regions.code, regionCode),
        eq(publications.year, numericYear),
        eq(publications.status, 'published'),
      ),
    )
    .limit(1)

  if (!row) return NextResponse.json({ error: 'not found' }, { status: 404 })

  const [job] = await db
    .select()
    .from(exportJobs)
    .where(and(eq(exportJobs.publicationId, row.publicationId), eq(exportJobs.status, 'done')))
    .orderBy(desc(exportJobs.createdAt))
    .limit(1)

  if (!job?.artifactKey) {
    return NextResponse.json({ error: 'PDF belum tersedia' }, { status: 404 })
  }

  const localPath = resolveLocalArtifact(job.artifactKey)
  if (localPath) {
    try {
      const pdf = await readFile(localPath)
      return new Response(pdf, {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${regionCode}-${numericYear}.pdf"`,
          'Cache-Control': 'no-store',
        },
      })
    } catch {
      return NextResponse.json({ error: 'PDF lokal tidak ditemukan' }, { status: 404 })
    }
  }

  const url = await presignDownload(job.artifactKey)
  return NextResponse.redirect(url, 302)
}

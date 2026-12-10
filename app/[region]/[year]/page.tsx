import Link from 'next/link'
import { notFound } from 'next/navigation'
import { and, eq } from 'drizzle-orm'
import SiteHeader from '@/components/SiteHeader'
import { db } from '@/db'
import { exportJobs, pages, publications, regions } from '@/db/schema'

export const dynamic = 'force-dynamic'

export default async function PublicPublicationPage({
  params,
}: {
  params: Promise<{ region: string; year: string }>
}) {
  const { region: regionCode, year } = await params
  const numericYear = Number(year)
  if (!Number.isInteger(numericYear)) notFound()

  const [row] = await db
    .select({ publication: publications, region: regions })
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

  if (!row) notFound()

  const [pageRows, jobs] = await Promise.all([
    db.select().from(pages).where(eq(pages.publicationId, row.publication.id)).orderBy(pages.position),
    db
      .select()
      .from(exportJobs)
      .where(and(eq(exportJobs.publicationId, row.publication.id), eq(exportJobs.status, 'done')))
      .orderBy(exportJobs.createdAt)
      .limit(1),
  ])

  const latest = jobs[0]

  return (
    <>
      <SiteHeader />
      <main className="page container">
        <p className="muted">
          <Link href="/">Publikasi</Link> / {row.region.name} {row.publication.year}
        </p>
        <div className="hero">
          <span className="badge">Publikasi terbit</span>
          <h1>{row.publication.title}</h1>
          <p>
            Kecamatan {row.region.name} · tahun data {row.publication.year} · edisi{' '}
            {row.publication.edition}
          </p>
          <div className="actions">
            {latest ? (
              <a className="btn" href={`/${row.region.code}/${row.publication.year}/pdf`}>
                Unduh PDF
              </a>
            ) : (
              <span className="badge warn">PDF belum tersedia</span>
            )}
          </div>
        </div>

        <div className="grid two" style={{ marginTop: 24 }}>
          <div className="card">
            <h2>Daftar halaman</h2>
            {pageRows.length === 0 ? (
              <div className="empty">Halaman belum diimpor.</div>
            ) : (
              <ol className="muted" style={{ lineHeight: 1.9, paddingLeft: 18 }}>
                {pageRows.map((page) => (
                  <li key={page.id}>
                    {page.position}. {page.title || page.kind}
                  </li>
                ))}
              </ol>
            )}
          </div>
          <div className="card">
            <h2>Tentang publikasi</h2>
            <p className="muted">
              Data disusun dari tabel statistik kecamatan. Angka final mengikuti sumber resmi
              BPS/instansi terkait.
            </p>
            {latest ? (
              <p className="muted">
                PDF dihasilkan {new Date(latest.updatedAt).toLocaleString('id-ID')}.
              </p>
            ) : null}
          </div>
        </div>
      </main>
    </>
  )
}

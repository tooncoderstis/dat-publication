import Link from 'next/link'
import { notFound } from 'next/navigation'
import { desc, eq } from 'drizzle-orm'
import SiteHeader from '@/components/SiteHeader'
import PublicationActions from '@/components/PublicationActions'
import { requireUser } from '@/lib/auth'
import { canEdit } from '@/lib/jwt'
import { db } from '@/db'
import { dataSnapshots, exportJobs, pages, publications, regions } from '@/db/schema'
import { requiredTableIds } from '@/lib/required-tables'
import { summarize } from '@/lib/validation'

export const dynamic = 'force-dynamic'

export default async function PublicationStudioPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const user = await requireUser()
  const { id } = await params

  const [row] = await db
    .select({ publication: publications, region: regions })
    .from(publications)
    .innerJoin(regions, eq(publications.regionId, regions.id))
    .where(eq(publications.id, id))
    .limit(1)

  if (!row) notFound()

  const [pageRows, snapshotRows, jobs] = await Promise.all([
    db.select().from(pages).where(eq(pages.publicationId, id)).orderBy(pages.position),
    db.select().from(dataSnapshots).where(eq(dataSnapshots.publicationId, id)),
    db
      .select()
      .from(exportJobs)
      .where(eq(exportJobs.publicationId, id))
      .orderBy(desc(exportJobs.createdAt))
      .limit(5),
  ])

  const summary = summarize(
    snapshotRows.map((snapshot) => ({
      tableId: snapshot.tableId,
      title: snapshot.title,
      rowCount: snapshot.rowCount,
      payload: snapshot.payload,
    })),
    requiredTableIds,
  )

  const latestJob = jobs[0]
  const publicPath = `/${row.region.code}/${row.publication.year}`

  return (
    <>
      <SiteHeader />
      <main className="page container">
        <p className="muted" style={{ marginBottom: 6 }}>
          <Link href="/studio">Studio</Link> / {row.region.name} {row.publication.year}
        </p>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 18, flexWrap: 'wrap' }}>
          <div>
            <h1 style={{ margin: 0 }}>{row.publication.title}</h1>
            <p className="muted" style={{ marginTop: 6 }}>
              Kode {row.region.code} · tahun data {row.publication.year} · edisi{' '}
              {row.publication.edition}
            </p>
          </div>
          <span className={row.publication.status === 'published' ? 'badge ok' : 'badge warn'}>
            {row.publication.status === 'published' ? 'Terbit' : 'Draf'}
          </span>
        </div>

        <div className="grid two" style={{ marginTop: 24, alignItems: 'start' }}>
          <div className="card">
            <h2>Validasi tabel</h2>
            <p className="muted">
              {summary.complete} lengkap · {summary.partial} kurang · {summary.empty} kosong
            </p>
            <div className="actions">
              {summary.canExport ? (
                <span className="badge ok">Siap ekspor</span>
              ) : (
                <span className="badge bad">Belum siap ekspor</span>
              )}
            </div>
            {canEdit(user.role) ? (
              <PublicationActions publicationId={id} status={row.publication.status} />
            ) : (
              <p className="muted">Role {user.role} tidak dapat mengubah publikasi.</p>
            )}
            {latestJob ? (
              <p className="muted" style={{ marginTop: 16 }}>
                Ekspor terakhir: <strong>{latestJob.status}</strong> · progres {latestJob.progress}%
                {latestJob.error ? ` · ${latestJob.error}` : ''}
              </p>
            ) : null}
            {row.publication.status === 'published' ? (
              <p style={{ marginTop: 12 }}>
                <Link className="btn secondary" href={publicPath}>
                  Lihat halaman publik
                </Link>
              </p>
            ) : null}
          </div>

          <div className="card">
            <h2>Halaman ({pageRows.length})</h2>
            <p style={{ marginTop: 0 }}>
              <Link className="btn secondary" href={`/studio/${id}/pages`}>
                Kelola pohon halaman & template
              </Link>
            </p>
            {pageRows.length === 0 ? (
              <div className="empty">
                Belum ada halaman. Impor baseline 144 halaman lewat skrip impor atau tambah manual.
              </div>
            ) : (
              <ul className="page-list">
                {pageRows.slice(0, 20).map((page) => (
                  <li key={page.id}>
                    <Link href={`/studio/${id}/pages/${page.id}`}>
                      {page.position}. {page.title || page.kind}
                    </Link>
                    <span className="badge">{page.kind}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="card" style={{ marginTop: 18 }}>
          <h2>Status per tabel</h2>
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Tabel</th>
                  <th>Status</th>
                  <th>Baris</th>
                  <th>Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {summary.results.map((result) => (
                  <tr key={result.tableId}>
                    <td>
                      {result.tableId} — {result.title}
                    </td>
                    <td>
                      <span
                        className={
                          result.status === 'complete'
                            ? 'badge ok'
                            : result.status === 'partial'
                              ? 'badge warn'
                              : 'badge bad'
                        }
                      >
                        {result.status}
                      </span>
                    </td>
                    <td>{result.rowCount}</td>
                    <td className="muted">{result.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </>
  )
}

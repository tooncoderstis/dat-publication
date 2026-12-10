import Link from 'next/link'
import { desc, eq } from 'drizzle-orm'
import SiteHeader from '@/components/SiteHeader'
import NewPublicationForm from '@/components/NewPublicationForm'
import { requireUser } from '@/lib/auth'
import { canEdit } from '@/lib/jwt'
import { db } from '@/db'
import { publications, regions } from '@/db/schema'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Studio — Dat Publication' }

export default async function StudioPage() {
  const user = await requireUser()
  let items: Array<{
    id: string
    title: string
    year: number
    edition: number
    status: string
    regionCode: string
    regionName: string
  }> = []

  try {
    items = await db
      .select({
        id: publications.id,
        title: publications.title,
        year: publications.year,
        edition: publications.edition,
        status: publications.status,
        regionCode: regions.code,
        regionName: regions.name,
      })
      .from(publications)
      .innerJoin(regions, eq(publications.regionId, regions.id))
      .orderBy(desc(publications.year), desc(publications.edition))
  } catch (error) {
    console.error('[studio] gagal memuat publikasi', error)
  }

  return (
    <>
      <SiteHeader />
      <main className="page container">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <h1 style={{ marginBottom: 4 }}>Studio</h1>
            <p className="muted" style={{ marginTop: 0 }}>
              Kelola publikasi, validasi tabel, dan ekspor PDF.
            </p>
          </div>
          <span className="badge">Login sebagai {user.role}</span>
        </div>

        <div className="grid two" style={{ marginTop: 24, alignItems: 'start' }}>
          <div className="card">
            <h2>Daftar publikasi</h2>
            {items.length === 0 ? (
              <div className="empty">Belum ada publikasi.</div>
            ) : (
              <ul className="page-list">
                {items.map((item) => (
                  <li key={item.id}>
                    <div>
                      <Link href={`/studio/${item.id}`}>
                        {item.regionName} · {item.year} · edisi {item.edition}
                      </Link>
                      <div className="muted" style={{ fontSize: 13 }}>
                        {item.title}
                      </div>
                    </div>
                    <span className={item.status === 'published' ? 'badge ok' : 'badge warn'}>
                      {item.status === 'published' ? 'Terbit' : 'Draf'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {canEdit(user.role) ? <NewPublicationForm /> : <div className="card">Akses lihat saja.</div>}
        </div>
      </main>
    </>
  )
}

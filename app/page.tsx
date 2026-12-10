import Link from 'next/link'
import { desc, eq } from 'drizzle-orm'
import SiteHeader from '@/components/SiteHeader'
import { db } from '@/db'
import { publications, regions } from '@/db/schema'

export const dynamic = 'force-dynamic'

async function loadPublications() {
  try {
    return await db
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
      .where(eq(publications.status, 'published'))
      .orderBy(desc(publications.year), desc(publications.edition))
  } catch (error) {
    console.error('[home] gagal memuat publikasi', error)
    return []
  }
}

export default async function HomePage() {
  const items = await loadPublications()

  return (
    <>
      <SiteHeader />
      <main className="page container">
        <section className="hero">
          <span className="badge">Studio Publikasi Statistik</span>
          <h1>Kelola publikasi kecamatan dalam satu alur.</h1>
          <p>
            Pilih kecamatan dan tahun, validasi tabel dari database, atur kanvas dan template
            halaman, lalu ekspor PDF final. Publik hanya melihat publikasi yang sudah diterbitkan.
          </p>
          <div className="actions">
            <Link className="btn" href="/studio">
              Buka Studio
            </Link>
            <Link className="btn secondary" href="/login">
              Masuk
            </Link>
          </div>
        </section>

        <section style={{ marginTop: 32 }}>
          <div className="grid two">
            <div className="card">
              <h2>Publikasi terbit</h2>
              {items.length === 0 ? (
                <div className="empty">
                  Belum ada publikasi terbit. Masuk ke studio, impor data, lalu terbitkan publikasi.
                </div>
              ) : (
                <ul className="page-list">
                  {items.map((item) => (
                    <li key={item.id}>
                      <div>
                        <Link href={`/${item.regionCode}/${item.year}`}>
                          {item.regionName} {item.year}
                        </Link>
                        <div className="muted" style={{ fontSize: 13 }}>
                          {item.title}
                        </div>
                      </div>
                      <span className="badge ok">Terbit</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="card">
              <h2>Alur kerja</h2>
              <ol className="muted" style={{ lineHeight: 1.9, paddingLeft: 18 }}>
                <li>Impor snapshot tabel dari database.</li>
                <li>Periksa status validasi tiap tabel.</li>
                <li>Atur template halaman dan background.</li>
                <li>Ekspor PDF lewat worker Slidev.</li>
                <li>Terbitkan untuk publik.</li>
              </ol>
            </div>
          </div>
        </section>
      </main>
    </>
  )
}

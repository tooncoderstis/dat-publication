import Link from 'next/link'
import { notFound } from 'next/navigation'
import { and, eq } from 'drizzle-orm'
import SiteHeader from '@/components/SiteHeader'
import PageCanvas from '@/components/PageCanvas'
import { requireUser } from '@/lib/auth'
import { db } from '@/db'
import { assets, blocks, pages, publications } from '@/db/schema'
import { presignDownload, publicUrl } from '@/lib/s3'

export const dynamic = 'force-dynamic'

export default async function PageEditor({
  params,
}: {
  params: Promise<{ id: string; pageId: string }>
}) {
  await requireUser(['admin', 'editor'])
  const { id, pageId } = await params

  const [page] = await db
    .select()
    .from(pages)
    .where(and(eq(pages.id, pageId), eq(pages.publicationId, id)))
    .limit(1)
  if (!page) notFound()

  const [publication] = await db
    .select()
    .from(publications)
    .where(eq(publications.id, id))
    .limit(1)

  const [blockRows, assetRows] = await Promise.all([
    db.select().from(blocks).where(eq(blocks.pageId, pageId)).orderBy(blocks.position),
    db.select().from(assets).where(eq(assets.publicationId, id)),
  ])

  const assetList = await Promise.all(
    assetRows.map(async (asset) => {
      let url = publicUrl(asset.key)
      if (!url) {
        try {
          url = await presignDownload(asset.key)
        } catch {
          url = null
        }
      }
      return { id: asset.id, key: asset.key, url }
    }),
  )

  return (
    <>
      <SiteHeader />
      <main className="page container">
        <p className="muted" style={{ marginBottom: 8 }}>
          <Link href="/studio">Studio</Link> / <Link href={`/studio/${id}`}>{publication?.title}</Link>{' '}
          / halaman {page.position}
        </p>
        <h1 style={{ marginTop: 0 }}>{page.title || `Halaman ${page.position}`}</h1>
        <PageCanvas
          pageId={page.id}
          publicationId={id}
          initialTitle={page.title}
          initialConfig={page.config}
          initialBackgroundAssetId={page.backgroundAssetId}
          blocks={blockRows.map((block) => ({
            id: block.id,
            type: block.type,
            position: block.position,
            props: block.props,
          }))}
          assets={assetList}
        />
      </main>
    </>
  )
}

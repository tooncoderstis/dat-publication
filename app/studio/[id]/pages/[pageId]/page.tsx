import Link from 'next/link'
import { notFound } from 'next/navigation'
import { and, eq, inArray } from 'drizzle-orm'
import SiteHeader from '@/components/SiteHeader'
import PageCanvas from '@/components/PageCanvas'
import { requireUser } from '@/lib/auth'
import { db } from '@/db'
import { assets, blocks, pageTemplates, pages, publications } from '@/db/schema'
import { resolvePageModels } from '@/lib/render'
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

  const [pageRows, templateRows, assetRows] = await Promise.all([
    db.select().from(pages).where(eq(pages.publicationId, id)).orderBy(pages.position),
    db.select().from(pageTemplates).where(eq(pageTemplates.publicationId, id)),
    db.select().from(assets).where(eq(assets.publicationId, id)),
  ])

  const pageIds = pageRows.map((row) => row.id)
  const blockRows = pageIds.length
    ? await db.select().from(blocks).where(inArray(blocks.pageId, pageIds)).orderBy(blocks.position)
    : []

  let model = null
  try {
    model = resolvePageModels({ pages: pageRows, templates: templateRows, blocks: blockRows }).find(
      (item) => item.id === pageId,
    )
  } catch (error) {
    console.warn('[editor] gagal meresolusi warisan:', (error as Error).message)
  }

  const assetList = await Promise.all(
    assetRows.map(async (asset) => {
      let url = publicUrl(asset.key)
      if (!url) {
        try {
          url = asset.key.startsWith('ref/') ? `/${asset.key}` : await presignDownload(asset.key)
        } catch {
          url = null
        }
      }
      return { id: asset.id, key: asset.key, url }
    }),
  )

  const template = templateRows.find((item) => item.id === page.templateId)
  const inheritedBlocks = (model?.blocks ?? [])
    .filter((block) => block.origin !== 'page')
    .map((block) => ({
      id: block.id,
      type: block.type,
      origin: block.origin,
      props: block.props,
    }))
  const inheritedBackground = model?.background.origin && model.background.origin !== 'page'
    ? {
        assetUrl: model.background.assetKey
          ? (assetList.find((asset) => asset.id === model!.background.assetKey)?.url ?? null)
          : null,
        color: model.background.color,
        origin: model.background.origin,
      }
    : null

  return (
    <>
      <SiteHeader />
      <main className="page container">
        <p className="muted" style={{ marginBottom: 8 }}>
          <Link href="/studio">Studio</Link> / <Link href={`/studio/${id}`}>{publication?.title}</Link>{' '}
          / halaman {page.position}
        </p>
        <h1 style={{ marginTop: 0 }}>{page.title || `Halaman ${page.position}`}</h1>
        <p className="muted">
          Template:{' '}
          {template ? (
            <Link href={`/studio/${id}/templates/${template.id}`}>{template.name}</Link>
          ) : (
            'tanpa template'
          )}
          {inheritedBackground ? ` · background diwarisi (${inheritedBackground.origin})` : ''}
          {inheritedBlocks.length ? ` · ${inheritedBlocks.length} blok warisan` : ''}
        </p>
        <PageCanvas
          pageId={page.id}
          publicationId={id}
          initialTitle={page.title}
          initialConfig={page.config}
          initialBackgroundAssetId={page.backgroundAssetId}
          blocks={blockRows
            .filter((block) => block.pageId === pageId)
            .map((block) => ({
              id: block.id,
              type: block.type,
              position: block.position,
              props: block.props,
            }))}
          assets={assetList}
          inheritedBackground={inheritedBackground}
          inheritedBlocks={inheritedBlocks}
        />
      </main>
    </>
  )
}

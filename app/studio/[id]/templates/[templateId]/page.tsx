import Link from 'next/link'
import { notFound } from 'next/navigation'
import { and, eq } from 'drizzle-orm'
import SiteHeader from '@/components/SiteHeader'
import TemplateEditor from '@/components/TemplateEditor'
import { requireUser } from '@/lib/auth'
import { db } from '@/db'
import { assets, pageTemplates, publications } from '@/db/schema'
import { presignDownload, publicUrl } from '@/lib/s3'

export const dynamic = 'force-dynamic'

export default async function TemplateEditorPage({
  params,
}: {
  params: Promise<{ id: string; templateId: string }>
}) {
  await requireUser(['admin', 'editor'])
  const { id, templateId } = await params

  const [template] = await db
    .select()
    .from(pageTemplates)
    .where(and(eq(pageTemplates.id, templateId), eq(pageTemplates.publicationId, id)))
    .limit(1)
  if (!template) notFound()

  const [publication] = await db
    .select()
    .from(publications)
    .where(eq(publications.id, id))
    .limit(1)

  const assetRows = await db.select().from(assets).where(eq(assets.publicationId, id))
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

  return (
    <>
      <SiteHeader />
      <main className="page container">
        <p className="muted" style={{ marginBottom: 8 }}>
          <Link href="/studio">Studio</Link> / <Link href={`/studio/${id}`}>{publication?.title}</Link> /
          <Link href={`/studio/${id}/pages`}> halaman</Link> / template
        </p>
        <h1 style={{ marginTop: 0 }}>{template.name}</h1>
        <TemplateEditor
          publicationId={id}
          templateId={template.id}
          initialName={template.name}
          initialBackgroundAssetId={template.backgroundAssetId}
          initialConfig={template.config}
          assets={assetList}
        />
      </main>
    </>
  )
}

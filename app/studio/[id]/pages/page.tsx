import Link from 'next/link'
import { notFound } from 'next/navigation'
import { eq } from 'drizzle-orm'
import SiteHeader from '@/components/SiteHeader'
import PageTree from '@/components/PageTree'
import CreateTemplateForm from '@/components/CreateTemplateForm'
import { requireUser } from '@/lib/auth'
import { canEdit } from '@/lib/jwt'
import { db } from '@/db'
import { pageTemplates, pages, publications } from '@/db/schema'

export const dynamic = 'force-dynamic'

export default async function PagesManagerPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const user = await requireUser(['admin', 'editor'])
  const { id } = await params

  const [publication] = await db
    .select()
    .from(publications)
    .where(eq(publications.id, id))
    .limit(1)
  if (!publication) notFound()

  const [pageRows, templateRows] = await Promise.all([
    db.select().from(pages).where(eq(pages.publicationId, id)).orderBy(pages.position),
    db.select().from(pageTemplates).where(eq(pageTemplates.publicationId, id)),
  ])

  return (
    <>
      <SiteHeader />
      <main className="page container">
        <p className="muted" style={{ marginBottom: 8 }}>
          <Link href="/studio">Studio</Link> / <Link href={`/studio/${id}`}>{publication.title}</Link> /
          kelola halaman
        </p>
        <h1 style={{ marginTop: 0 }}>Pohon halaman</h1>
        <p className="muted">
          Atur urutan, induk (parent), dan template tiap halaman. Halaman anak mewarisi background dan
          blok dari induk/template kecuali ditimpa.
        </p>

        <PageTree
          publicationId={id}
          pages={pageRows.map((page) => ({
            id: page.id,
            position: page.position,
            title: page.title,
            kind: page.kind,
            parentId: page.parentId,
            templateId: page.templateId,
          }))}
          templates={templateRows.map((template) => ({ id: template.id, name: template.name }))}
        />

        <section className="card" style={{ marginTop: 24 }}>
          <h2>Template</h2>
          {templateRows.length === 0 ? (
            <p className="muted">Belum ada template.</p>
          ) : (
            <ul className="page-list">
              {templateRows.map((template) => (
                <li key={template.id}>
                  <Link href={`/studio/${id}/templates/${template.id}`}>{template.name}</Link>
                  <span className="muted" style={{ fontSize: 12 }}>
                    {Array.isArray(template.config.blocks) ? `${template.config.blocks.length} blok` : 'tanpa blok'}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {canEdit(user.role) ? <CreateTemplateForm publicationId={id} /> : null}
        </section>
      </main>
    </>
  )
}

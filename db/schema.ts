import { relations } from 'drizzle-orm'
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'

export const roleEnum = pgEnum('role', ['admin', 'editor', 'viewer'])
export const publicationStatusEnum = pgEnum('publication_status', ['draft', 'published'])
export const pageKindEnum = pgEnum('page_kind', ['cover', 'static', 'table', 'ulasan', 'figure'])
export const blockTypeEnum = pgEnum('block_type', ['text', 'image', 'table', 'placeholder'])
export const snapshotStatusEnum = pgEnum('snapshot_status', ['complete', 'partial', 'empty'])
export const exportStatusEnum = pgEnum('export_status', ['queued', 'running', 'done', 'failed'])

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: varchar('email', { length: 255 }).notNull(),
    name: varchar('name', { length: 160 }).notNull(),
    passwordHash: text('password_hash').notNull(),
    role: roleEnum('role').notNull().default('viewer'),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('users_email_unique').on(table.email)],
)

export const regions = pgTable(
  'regions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    code: varchar('code', { length: 20 }).notNull(),
    name: varchar('name', { length: 160 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('regions_code_unique').on(table.code)],
)

export const publications = pgTable(
  'publications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    regionId: uuid('region_id')
      .notNull()
      .references(() => regions.id, { onDelete: 'restrict' }),
    year: integer('year').notNull(),
    edition: integer('edition').notNull().default(1),
    title: varchar('title', { length: 255 }).notNull(),
    status: publicationStatusEnum('status').notNull().default('draft'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('publications_region_year_edition_unique').on(
      table.regionId,
      table.year,
      table.edition,
    ),
  ],
)

export const assets = pgTable(
  'assets',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    publicationId: uuid('publication_id').references(() => publications.id, { onDelete: 'cascade' }),
    key: text('key').notNull(),
    mime: varchar('mime', { length: 120 }).notNull(),
    size: integer('size').notNull().default(0),
    width: integer('width'),
    height: integer('height'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('assets_key_unique').on(table.key)],
)

export const pageTemplates = pgTable('page_templates', {
  id: uuid('id').primaryKey().defaultRandom(),
  publicationId: uuid('publication_id')
    .notNull()
    .references(() => publications.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 160 }).notNull(),
  backgroundAssetId: uuid('background_asset_id').references(() => assets.id, { onDelete: 'set null' }),
  config: jsonb('config').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const pages = pgTable(
  'pages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    publicationId: uuid('publication_id')
      .notNull()
      .references(() => publications.id, { onDelete: 'cascade' }),
    templateId: uuid('template_id').references(() => pageTemplates.id, { onDelete: 'set null' }),
    parentId: uuid('parent_id'),
    position: integer('position').notNull(),
    title: varchar('title', { length: 255 }).notNull().default(''),
    kind: pageKindEnum('kind').notNull().default('static'),
    backgroundAssetId: uuid('background_asset_id').references(() => assets.id, { onDelete: 'set null' }),
    config: jsonb('config').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('pages_publication_position_unique').on(table.publicationId, table.position),
    index('pages_publication_idx').on(table.publicationId),
  ],
)

export const blocks = pgTable(
  'blocks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    pageId: uuid('page_id')
      .notNull()
      .references(() => pages.id, { onDelete: 'cascade' }),
    type: blockTypeEnum('type').notNull(),
    position: integer('position').notNull().default(0),
    props: jsonb('props').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('blocks_page_idx').on(table.pageId, table.position)],
)

export const dataSnapshots = pgTable(
  'data_snapshots',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    publicationId: uuid('publication_id')
      .notNull()
      .references(() => publications.id, { onDelete: 'cascade' }),
    tableId: varchar('table_id', { length: 20 }).notNull(),
    title: varchar('title', { length: 255 }).notNull().default(''),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default({}),
    status: snapshotStatusEnum('status').notNull().default('empty'),
    rowCount: integer('row_count').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('data_snapshots_table_unique').on(table.publicationId, table.tableId)],
)

export const exportJobs = pgTable(
  'export_jobs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    publicationId: uuid('publication_id')
      .notNull()
      .references(() => publications.id, { onDelete: 'cascade' }),
    status: exportStatusEnum('status').notNull().default('queued'),
    progress: integer('progress').notNull().default(0),
    artifactKey: text('artifact_key'),
    error: text('error'),
    requestedBy: uuid('requested_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('export_jobs_publication_idx').on(table.publicationId)],
)

export const regionsRelations = relations(regions, ({ many }) => ({
  publications: many(publications),
}))

export const publicationsRelations = relations(publications, ({ one, many }) => ({
  region: one(regions, { fields: [publications.regionId], references: [regions.id] }),
  pages: many(pages),
  templates: many(pageTemplates),
  snapshots: many(dataSnapshots),
  jobs: many(exportJobs),
}))

export const pagesRelations = relations(pages, ({ one, many }) => ({
  publication: one(publications, { fields: [pages.publicationId], references: [publications.id] }),
  template: one(pageTemplates, { fields: [pages.templateId], references: [pageTemplates.id] }),
  blocks: many(blocks),
}))

export const blocksRelations = relations(blocks, ({ one }) => ({
  page: one(pages, { fields: [blocks.pageId], references: [pages.id] }),
}))

export type User = typeof users.$inferSelect
export type Publication = typeof publications.$inferSelect
export type Page = typeof pages.$inferSelect
export type Block = typeof blocks.$inferSelect
export type DataSnapshot = typeof dataSnapshots.$inferSelect
export type ExportJob = typeof exportJobs.$inferSelect

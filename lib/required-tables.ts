import extract from '@/data/php-extract.json'

export const requiredTableIds = Object.keys(extract.tables)
export const requiredTables = requiredTableIds.map((id) => ({
  id,
  title: extract.tables[id as keyof typeof extract.tables].title_text,
}))

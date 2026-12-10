import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  console.warn('[db] DATABASE_URL belum diset; query akan gagal sampai env diisi.')
}

const globalForDb = globalThis as unknown as { pool?: Pool }

const pool =
  globalForDb.pool ??
  new Pool(
    connectionString
      ? { connectionString, max: 10 }
      : { host: '127.0.0.1', port: 5432, database: 'postgres', user: 'postgres', password: '', max: 2 },
  )
if (process.env.NODE_ENV !== 'production') globalForDb.pool = pool

export const db = drizzle(pool, { schema })
export { pool }

import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { eq } from 'drizzle-orm'
import { db } from './index'
import { publications, regions, users } from './schema'

async function main() {
  const email = process.env.ADMIN_EMAIL ?? 'admin@dat-publication.local'
  const password = process.env.ADMIN_PASSWORD
  if (!password) {
    throw new Error('ADMIN_PASSWORD wajib diisi untuk seed')
  }

  const passwordHash = await bcrypt.hash(password, 12)

  const [admin] = await db
    .insert(users)
    .values({ email, name: 'Administrator', passwordHash, role: 'admin' })
    .onConflictDoUpdate({
      target: users.email,
      set: { passwordHash, role: 'admin', active: true },
    })
    .returning()

  const [region] = await db
    .insert(regions)
    .values({ code: '1709030', name: 'Taba Penanjung' })
    .onConflictDoUpdate({ target: regions.code, set: { name: 'Taba Penanjung' } })
    .returning()

  const existing = await db
    .select()
    .from(publications)
    .where(eq(publications.regionId, region.id))
    .limit(1)

  if (existing.length === 0) {
    await db.insert(publications).values({
      regionId: region.id,
      year: 2025,
      edition: 2026,
      title: 'Kecamatan Taba Penanjung Dalam Angka 2026',
      status: 'draft',
      createdBy: admin.id,
    })
  }

  console.log(`Seed selesai. Admin: ${email}`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})

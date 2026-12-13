import { z } from 'zod'

export const registerSchema = z
  .object({
    name: z
      .string({ error: 'Nama wajib diisi' })
      .trim()
      .min(2, 'Nama minimal 2 karakter')
      .max(160, 'Nama maksimal 160 karakter'),
    email: z
      .string({ error: 'Email wajib diisi' })
      .trim()
      .toLowerCase()
      .email('Format email tidak valid')
      .max(255, 'Email maksimal 255 karakter'),
    // bcryptjs memotong input di 72 byte; batasi agar password tidak terpotong diam-diam.
    password: z
      .string({ error: 'Password wajib diisi' })
      .min(8, 'Password minimal 8 karakter')
      .max(72, 'Password maksimal 72 karakter'),
    confirmPassword: z.string({ error: 'Konfirmasi password wajib diisi' }).min(1, 'Konfirmasi password wajib diisi'),
  })
  .refine((input) => input.password === input.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Konfirmasi password tidak sama',
  })

export type RegisterInput = z.infer<typeof registerSchema>

export class DuplicateEmailError extends Error {
  constructor() {
    super('Email sudah terdaftar')
    this.name = 'DuplicateEmailError'
  }
}

type PgError = { code?: unknown; constraint?: unknown; cause?: unknown }

/**
 * Drizzle membungkus error driver Postgres (`DrizzleQueryError`), sehingga kode
 * `23505` biasanya berada di `error.cause`, bukan di error teratas. Telusuri
 * rantai cause dan pastikan pelanggarannya berasal dari indeks email pengguna.
 */
export function isDuplicateEmailError(error: unknown) {
  let current: unknown = error
  for (let depth = 0; depth < 5 && current; depth += 1) {
    const candidate = current as PgError
    if (candidate.code === '23505') {
      const constraint = typeof candidate.constraint === 'string' ? candidate.constraint : ''
      if (!constraint || constraint === 'users_email_unique') return true
      return false
    }
    current = candidate.cause
  }
  return false
}

/** Pesan pertama dari validasi, dipakai sebagai `error` tunggal untuk UI. */
export function firstIssueMessage(flattened: {
  formErrors: string[]
  fieldErrors: Record<string, string[] | undefined>
}) {
  if (flattened.formErrors.length > 0) return flattened.formErrors[0]
  for (const messages of Object.values(flattened.fieldErrors)) {
    if (messages && messages.length > 0) return messages[0]
  }
  return 'Input tidak valid'
}

export function registrationEnabled() {
  return process.env.ALLOW_REGISTRATION !== 'false'
}

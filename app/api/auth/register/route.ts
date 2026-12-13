import { NextResponse } from 'next/server'
import { login, registerUser } from '@/lib/auth'
import { DuplicateEmailError, firstIssueMessage, registerSchema, registrationEnabled } from '@/lib/users'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  if (!registrationEnabled()) {
    return NextResponse.json({ error: 'Pendaftaran sedang ditutup' }, { status: 403 })
  }

  const body = await request.json().catch(() => null)
  const parsed = registerSchema.safeParse(body)
  if (!parsed.success) {
    const flattened = parsed.error.flatten()
    return NextResponse.json(
      { error: firstIssueMessage(flattened), issues: flattened },
      { status: 400 },
    )
  }

  const { name, email, password } = parsed.data

  try {
    await registerUser({ name, email, password })
  } catch (error) {
    if (error instanceof DuplicateEmailError) {
      return NextResponse.json({ error: 'Email sudah terdaftar' }, { status: 409 })
    }
    console.error('[register] gagal membuat akun', error)
    return NextResponse.json({ error: 'Gagal membuat akun' }, { status: 500 })
  }

  // Langsung buat sesi agar pengguna baru masuk ke studio tanpa login ulang.
  await login(email.toLowerCase(), password)

  return NextResponse.json({ ok: true, role: 'viewer' }, { status: 201 })
}

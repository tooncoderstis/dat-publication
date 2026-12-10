import { NextResponse } from 'next/server'
import { z } from 'zod'
import { login } from '@/lib/auth'

export const dynamic = 'force-dynamic'

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(200),
})

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Input tidak valid' }, { status: 400 })
  }

  const user = await login(parsed.data.email.toLowerCase(), parsed.data.password)
  if (!user) {
    return NextResponse.json({ error: 'Email atau password salah' }, { status: 401 })
  }

  return NextResponse.json({ ok: true, role: user.role })
}

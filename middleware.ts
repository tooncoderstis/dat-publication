import { NextResponse, type NextRequest } from 'next/server'
import { verifySession } from '@/lib/jwt'

const COOKIE = 'dp_session'

export async function middleware(request: NextRequest) {
  const token = request.cookies.get(COOKIE)?.value
  const session = token ? await verifySession(token) : null
  const { pathname } = request.nextUrl

  if (pathname.startsWith('/api/studio')) {
    if (!session) {
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
    }
    if (session.role === 'viewer') {
      return NextResponse.json({ error: 'forbidden' }, { status: 403 })
    }
    return NextResponse.next()
  }

  if (pathname.startsWith('/studio') && !session) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    url.searchParams.set('next', pathname)
    return NextResponse.redirect(url)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/studio/:path*', '/api/studio/:path*'],
}

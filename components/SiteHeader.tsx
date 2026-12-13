import Link from 'next/link'
import { getSession } from '@/lib/auth'

export default async function SiteHeader() {
  const session = await getSession()
  return (
    <header className="site-header">
      <div className="container">
        <Link className="brand" href="/">
          <span className="brand-mark">DP</span>
          <span>Dat Publication</span>
        </Link>
        <nav className="nav">
          <Link href="/">Publikasi</Link>
          {session ? (
            <>
              <Link href="/studio">Studio</Link>
              <span className="muted" style={{ color: '#9ca3af' }}>
                {session.name} · {session.role}
              </span>
              <form action="/api/auth/logout" method="post">
                <button className="btn secondary" type="submit">
                  Keluar
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/register">Daftar</Link>
              <Link className="btn" href="/login">
                Masuk Studio
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}

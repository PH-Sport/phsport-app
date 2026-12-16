import { type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

export async function middleware(request: NextRequest) {
  return await updateSession(request)
}

// Lista escrita a mano: Next.js la exige literal. Toda pantalla nueva del panel
// tiene que entrar aquí, o se sirve sin sesión y la sesión no se renueva en ella;
// `middleware.test.ts` lo vigila (se olvidaron el campograma y Revisión).
export const config = {
  matcher: [
    '/login',
    '/invite/:path*',
    '/auth/:path*',
    '/reset-password',
    '/inicio/:path*',
    '/disenos/:path*',
    '/mi-semana/:path*',
    '/ajustes/:path*',
    '/semana/:path*',
    '/ayuda/:path*',
    '/campograma/:path*',
    '/revision/:path*',
    '/mercado/:path*',
  ],
}

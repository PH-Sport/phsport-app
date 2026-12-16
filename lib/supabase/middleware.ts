import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { config } from '@/lib/config'
import { logger } from '@/lib/utils/logger'
import { failedLinkPath } from '@/lib/utils/auth-link'
import { homeForProfile, toProfile, PROFILE_WITH_ROLES_SELECT } from '@/lib/utils/access'
import { DEV_VIEW_COOKIE, parseDevView } from '@/lib/utils/navigation'

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

  const supabase = createServerClient(
    config.supabase.url,
    config.supabase.anonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  // Sin cookie de sesión, getUser() no devuelve «usuario nulo» sin más: devuelve
  // también un error (AuthSessionMissingError). Tratarlo como fallo salía caro:
  // el anónimo se servía la página protegida entera y era el cliente quien lo
  // mandaba a /login (revisión del 2026-09-21). Sin sesión es «sin sesión»; el
  // retorno temprano se reserva para errores de verdad (red, Auth caído).
  const noSession = !user && (!userError || userError.name === 'AuthSessionMissingError')
  if (userError && !noSession) {
    logger.serverError('[Auth] getUser error in middleware:', userError)
    return response
  }

  const path = request.nextUrl.pathname

  // Handlers que canjean un token de email (recuperación, invitación, cambio de email).
  // Tener sesión abierta no puede desviarlos: el enlace debe llegar a su destino aunque
  // el usuario siga logueado en ese navegador —el caso típico de "olvidé la contraseña".
  const isAuthHandler = path.startsWith('/auth')

  // Rutas públicas que no requieren auth
  const isPublicRoute = path === '/login' || path.startsWith('/invite') || isAuthHandler

  // Redirecciones
  if (!user && !isPublicRoute) {
    // A la contraseña nueva solo se llega desde el enlace del correo: sin sesión, es
    // que ese enlace ya se usó o caducó, y la entrada lo dice.
    if (path === '/reset-password') {
      return NextResponse.redirect(new URL(failedLinkPath('recovery'), request.url))
    }
    // Si no hay usuario y trata de ir a protegida -> Login
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  // Con la sesión abierta, la entrada lleva dentro; menos si trae un enlace que ya no
  // vale: sin verlo, quien lo pulsó acababa en Inicio sin saber qué había pasado (F3.11).
  const showsFailedLink = path === '/login' && request.nextUrl.searchParams.has('error')

  if (user && isPublicRoute && !isAuthHandler && !showsFailedLink) {
    // Solo en el caso raro —entrar en /login o en una invitación con sesión
    // abierta— hace falta saber qué cara toca (mánager, diseñador o agente), y
    // eso sí exige leer el perfil. El camino normal no pasa por aquí ni toca
    // la base: cada consulta de este archivo la paga cada navegación.
    const { data: raw } = await supabase
      .from('profiles')
      .select(PROFILE_WITH_ROLES_SELECT)
      .eq('id', user.id)
      .maybeSingle()
    const url = request.nextUrl.clone()
    url.pathname = homeForProfile(
      raw ? toProfile(raw) : null,
      parseDevView(request.cookies.get(DEV_VIEW_COOKIE)?.value)
    )
    return NextResponse.redirect(url)
  }

  return response
}

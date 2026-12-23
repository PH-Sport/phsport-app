import type { Metadata, Viewport } from 'next';
import { GeistSans } from 'geist/font/sans';
// No te fíes de este orden: compilada, la app carga los estilos de Mochi DESPUÉS de
// los suyos (medido el 2026-12-15), así que una clase suelta de Tailwind en una pieza
// de Mochi (`hidden`, `ml-auto`) pierde. Va en un envoltorio: ver
// `.claude/rules/componentes-ui.md`. Su fuente ya es la de la app (lee
// --font-geist-sans, que pone GeistSans en <html>).
import 'mochi-ui/styles.css';
import './globals.css';
import { ThemeProvider } from '@/components/providers/theme-provider';
import { SWRProvider } from '@/components/providers/swr-provider';
import { MotionProvider } from '@/components/providers/motion-provider';
import { AccentSync } from '@/components/providers/accent-sync';
import { InputModality } from '@/components/providers/input-modality';
import { AuthProvider } from '@/lib/auth/auth-context';
import { getServerAuth } from '@/lib/auth/get-server-auth';
import { Toaster } from '@/components/ui/toast';
import { ServiceWorkerRegister } from '@/components/pwa/service-worker-register';
import { InstallCapture } from '@/components/pwa/install-prompt';
import { STARTUP_IMAGES } from '@/lib/pwa/splash';
import {
  accentThemeCss,
  accentInitScript,
  ACCENT_STORAGE_KEY,
} from '@/lib/theme/accent-colors';

// viewport-fit=cover: la app dibuja bajo el notch/home-indicator (las safe-areas
// se compensan con env(safe-area-inset-*) en shell y overlays). Base del porteo PWA.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' }, // --background light (blanco)
    { media: '(prefers-color-scheme: dark)', color: '#121317' },  // --background dark (charcoal)
  ],
};

export const metadata: Metadata = {
  title: 'PHSPORT Dashboard',
  // Sale al compartir cualquier enlace, también el de invitar: la app es de toda la
  // agencia, no de un departamento.
  description: 'La app de trabajo de PHSPORT',
  // Modo standalone limpio al «Añadir a inicio» en iOS (Fase A del porteo PWA).
  appleWebApp: {
    capable: true,
    title: 'PHSPORT',
    statusBarStyle: 'default',
    startupImage: STARTUP_IMAGES,
  },
  // Next 15 emite el estándar moderno `mobile-web-app-capable`; añadimos la meta
  // clásica de Apple como seguro para iOS antiguos (el manifest ya cubre 16.4+).
  other: {
    'apple-mobile-web-app-capable': 'yes',
  },
  icons: {
    icon: [
      {
        url: '/images/logo-ph-sport-gold.svg?v=3',
        type: 'image/svg+xml',
      },
      {
        url: '/images/logo-ph-sport-gold-32.png?v=3',
        sizes: '32x32',
        type: 'image/png',
      },
    ],
    // v=4: nuevo arte white-on-black (antes el logo dorado).
    apple: '/images/apple-touch-icon.png?v=4',
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Auth resuelta en servidor: el AuthProvider arranca ya autenticado (sin spinner).
  const { user, profile } = await getServerAuth();

  return (
    <html
      lang="es"
      className={GeistSans.variable}
      suppressHydrationWarning
    >
      <head>
        {/* Acentos personalizables: reglas por [data-accent] (claro/oscuro). */}
        <style
          id="ph-accent-theme"
          dangerouslySetInnerHTML={{ __html: accentThemeCss() }}
        />
        {/* Aplica el acento cacheado antes del primer pintado (anti-flash). */}
        <script
          dangerouslySetInnerHTML={{ __html: accentInitScript(ACCENT_STORAGE_KEY) }}
        />
      </head>
      <body className="font-sans antialiased">
        {/* Por defecto manda el dispositivo; quien quiera fijarlo lo elige en
            el menú de perfil o en Ajustes → Apariencia.
            Dos marcas en <html>: la clase `dark`, que lee Tailwind, y
            `data-theme`, que es lo único que lee Mochi (su README, «Temas»).
            Quitar cualquiera de las dos deja media app en el tema equivocado. */}
        <InputModality />
        <ThemeProvider attribute={['class', 'data-theme']} defaultTheme="system" enableSystem>
          <MotionProvider>
            <AuthProvider initialUser={user} initialProfile={profile}>
              <AccentSync />
              <ServiceWorkerRegister />
              <SWRProvider>
                {children}
              </SWRProvider>
              {/* Solo escucha el evento de instalar; lo que se ve está en la pantalla de entrada y en Ajustes. */}
              <InstallCapture />
            </AuthProvider>
          </MotionProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}

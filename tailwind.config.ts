import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';

const config: Config = {
  darkMode: ['class'],
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    // Los únicos dos archivos de `lib/` con clases: el recuadro de la app y el color de cada
    // rol. Sin nombrarlos, llegaban a los estilos solo si alguien las repetía a mano en otro
    // componente; en Miembros, gestores y agentes salían sin círculo tras las iniciales.
    './lib/ui/surface-variants.ts',
    './lib/utils/access.ts',
  ],
  theme: {
    extend: {
      // La pila completa (con sus fallbacks) vive en globals.css: --font-sans es la
      // única fuente de verdad. Aquí solo se referencia.
      fontFamily: {
        sans: ['var(--font-sans)'],
        heading: ['var(--font-sans)'],
      },
      // Escala de espaciado semántica (4pt) — p-md, gap-lg, space-y-sm…
      // Regla: cards default=lg(24), cards compact=md(16). Fin del p-4/5/6 ad-hoc.
      spacing: {
        '2xs': '0.25rem', //  4px
        xs: '0.5rem',     //  8px
        sm: '0.75rem',    // 12px
        md: '1rem',       // 16px
        lg: '1.5rem',     // 24px
        xl: '2rem',       // 32px
        '2xl': '3rem',    // 48px
        '3xl': '4rem',    // 64px
      },
      // Escala tipográfica fija (app UI, no fluida) — un solo peso de heading (600)
      fontSize: {
        'page-title': ['1.75rem', { lineHeight: '2.25rem', letterSpacing: '-0.02em', fontWeight: '600' }],
        section: ['1.25rem', { lineHeight: '1.75rem', letterSpacing: '-0.015em', fontWeight: '600' }],
        'card-title': ['1rem', { lineHeight: '1.5rem', fontWeight: '600' }],
        body: ['0.875rem', { lineHeight: '1.25rem' }],
        caption: ['0.75rem', { lineHeight: '1rem' }],
        // Rótulo de sección — footnote de iOS (13pt), caja de frase, sin tracking.
        // La versión anterior (mono 11px + 0.18em + uppercase) era voz de dashboard,
        // no de app nativa: SF Pro no espacia mayúsculas. Único token de la fase 1.5
        // que afecta también a escritorio: un token tipográfico no se bifurca por
        // viewport sin duplicarlo, y duplicarlo sería peor.
        eyebrow: ['0.8125rem', { lineHeight: '1.125rem', letterSpacing: '0', fontWeight: '600' }],
      },
      // Elevación — las sombras de Mochi, para que las tarjetas de la app y las piezas
      // de Mochi se levanten igual.
      boxShadow: {
        raised: 'var(--mochi-shadow-surface)',
        overlay: 'var(--mochi-shadow-overlay)',
        // La pestaña activa de la navegación: blanca sobre blanco, se levanta solo
        // con esta sombra en capas (la «burbuja» que eligió Mario).
        bubble:
          '0 1px 1px rgb(0 0 0 / 0.06), 0 4px 10px rgb(0 0 0 / 0.12), 0 12px 24px -8px rgb(0 0 0 / 0.22)',
      },
      transitionTimingFunction: {
        // Las curvas de Mochi, para los cambios sueltos de color u opacidad. Cada una va con
        // su duración (`ease-fade duration-fade`): la curva es la de ese muelle y no otra.
        fade: 'var(--mochi-ease-fade-in)',
        color: 'var(--mochi-ease-color)',
        snappy: 'var(--mochi-ease-snappy)',
      },
      transitionDuration: {
        fade: 'var(--mochi-duration-fade-in)',
        color: 'var(--mochi-duration-color)',
        snappy: 'var(--mochi-duration-snappy)',
      },
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
          // El acento como texto: legible sobre blanco (ver --primary-text).
          text: 'hsl(var(--primary-text))',
          // El acento como relleno o icono suelto sobre blanco (ver --primary-deep).
          deep: 'hsl(var(--primary-deep))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        panel: {
          DEFAULT: 'hsl(var(--panel))',
          foreground: 'hsl(var(--panel-foreground))',
          active: {
            DEFAULT: 'hsl(var(--panel-active))',
            foreground: 'hsl(var(--panel-active-foreground))',
          },
          hover: 'hsl(var(--panel-hover))',
          border: 'hsl(var(--panel-border))',
        },
        sidebar: {
          DEFAULT: 'hsl(var(--sidebar))',
          foreground: 'hsl(var(--sidebar-foreground))',
          hover: 'hsl(var(--sidebar-hover))',
          border: 'hsl(var(--sidebar-border))',
        },
        status: {
          success: 'hsl(var(--status-success))',
          warning: 'hsl(var(--status-warning))',
          error: 'hsl(var(--status-error))',
          info: 'hsl(var(--status-info))',
        },
        'role-designer': 'hsl(var(--role-designer))',
        pitch: {
          a: 'hsl(var(--pitch-a))',
          b: 'hsl(var(--pitch-b))',
        },
        position: {
          por: 'hsl(var(--position-por))',
          def: 'hsl(var(--position-def))',
          med: 'hsl(var(--position-med))',
          ata: 'hsl(var(--position-ata))',
        },
        situation: {
          loaned: 'hsl(var(--situation-loaned))',
          pending: 'hsl(var(--situation-pending))',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
        // Las esquinas de Mochi: la tarjeta (32 px), lo que flota sobre la página (22 px)
        // y la fila resaltada de una lista que flota (14 px).
        surface: 'var(--mochi-radius-xl)',
        overlay: 'var(--mochi-radius-lg)',
        row: 'var(--mochi-radius-row)',
        // Lo que va dentro de una tarjeta, una ventana o un panel: la fija quien lo
        // contiene, como a los botones de Mochi (16 px en las de 32, 11 en las de 22).
        nested: 'var(--mochi-nested-radius, var(--mochi-radius-xl-control))',
      },
    },
  },
  plugins: [animate],
};

export default config;
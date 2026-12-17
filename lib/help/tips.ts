/**
 * Catálogo de consejos — ÚNICA fuente de verdad.
 *
 * De aquí beben las dos caras del sistema: el consejo que asoma en la
 * interfaz (`<Tip>`, `<HelpHint>`) y la página `/ayuda`. Si el texto viviera
 * en los dos sitios, en tres meses dirían cosas distintas.
 *
 * Para añadir un consejo: una entrada aquí y ya sale en Ayuda, agrupado por
 * su sección y filtrado por su audiencia. Nada más que tocar.
 */

/** Agrupación temática. El orden de este objeto es el orden en /ayuda. */
export type HelpSection = 'buscar' | 'reparto' | 'entregas' | 'taller' | 'cuenta';

/** A quién le sirve el consejo: a todos, a la cara de gestión o a la de diseñador. */
export type HelpAudience = 'todos' | 'manager' | 'designer';

export interface HelpSectionMeta {
  id: HelpSection;
  /** Rótulo eyebrow de la sección. */
  label: string;
}

/**
 * Secciones en orden de lectura: primero lo que más se pregunta.
 * El array manda: `groupTipsBySection` lo recorre tal cual.
 */
export const HELP_SECTIONS: readonly HelpSectionMeta[] = [
  {
    id: 'buscar',
    label: 'Encontrar trabajo',
  },
  {
    id: 'reparto',
    label: 'Reparto y carga',
  },
  {
    id: 'entregas',
    label: 'Entregas y plazos',
  },
  {
    id: 'taller',
    label: 'Crear diseños',
  },
  {
    id: 'cuenta',
    label: 'Tu cuenta y este dispositivo',
  },
] as const;

export interface HelpTip {
  /**
   * Ancla estable: es el `#id` de /ayuda y la clave con la que se recuerda
   * que ya lo descartaste. Renombrarlo rompe los enlaces guardados y hace
   * reaparecer un aviso ya visto — trátalo como una URL pública.
   */
  id: string;
  /** Afirmación corta. Debe entenderse suelta, sin leer el cuerpo. */
  title: string;
  /**
   * UNA frase, dos como mucho. Si necesita más, o el consejo sobra o hay dos
   * consejos metidos en uno. El cuadro se lee de un vistazo o no se lee.
   */
  body: string;
  section: HelpSection;
  audience: HelpAudience;
  /**
   * Términos por los que alguien buscaría esto y que no están en el texto.
   * No repitas palabras del título ni del cuerpo: ya se buscan solas.
   */
  keywords?: readonly string[];
}

/**
 * Los consejos.
 *
 * Criterio de admisión, para que esto no se llene de relleno: entra si
 * explica algo que la interfaz no puede decir por sí sola y que, sin
 * saberlo, lleva a una conclusión equivocada. «Pulsa el botón para abrir el
 * diálogo» no entra. «El buscador no mira fuera de la semana elegida» sí,
 * porque quien no lo sabe concluye que el diseño no existe.
 */
export const HELP_TIPS: readonly HelpTip[] = [
  // ─── Encontrar trabajo ──────────────────────────────────────
  {
    id: 'rango-de-fechas',
    title: '¿No ves un diseño?',
    body: 'Será de otra semana. Búscalo por su nombre.',
    section: 'buscar',
    audience: 'todos',
    keywords: ['desaparecido', 'no aparece', 'perdido', 'falta', 'filtro', 'fechas'],
  },
  {
    id: 'buscador-alcance',
    title: 'El buscador distingue las tildes',
    body: '«Jose» no encuentra «José».',
    section: 'buscar',
    audience: 'todos',
    keywords: ['buscar', 'búsqueda', 'no encuentro', 'resultados', 'acentos', 'jugador', 'equipo', 'fechas'],
  },
  {
    id: 'punto-semanas-futuras',
    title: 'El punto que late junto a la semana',
    body: 'Hay trabajo en semanas posteriores.',
    section: 'buscar',
    // Solo sale en Inicio y en el móvil; a quien diseña, su Semana se lo dice con palabras.
    audience: 'manager',
    keywords: ['punto', 'dorado', 'parpadea', 'futuro', 'próxima semana'],
  },

  // ─── Reparto y carga ────────────────────────────────────────
  {
    id: 'peso-por-tipo',
    title: 'El reparto cuenta peso, no número de diseños',
    body: 'Rápida 1, media 2, pesada 4.',
    section: 'reparto',
    audience: 'todos',
    keywords: ['esfuerzo', 'equilibrio', 'carga', 'matchday'],
  },
  {
    id: 'tipo-decide-quien',
    title: 'El tipo decide a quién le toca',
    body: 'Si no es el correcto, el reparto se descuadra.',
    section: 'reparto',
    audience: 'todos',
    keywords: ['pieza', 'peso', 'matchday', 'categoría'],
  },
  {
    id: 'semana-de-entrega',
    title: 'Se reparte según la semana de entrega',
    body: 'Si cambias la fecha, puede cambiar el reparto.',
    section: 'reparto',
    audience: 'manager',
    keywords: ['mover', 'carga', 'reasignar'],
  },
  {
    id: 'carga-capacidad',
    title: 'El «4 / 8» es lo pendiente frente a lo que puede llevar',
    body: '«Sobrecarga» avisa, pero deja asignar más.',
    section: 'reparto',
    audience: 'manager',
    keywords: ['capacidad', 'peso', 'ocupación'],
  },
  {
    id: 'reparto-empate',
    title: 'En empate, se turnan',
    body: 'Con la misma carga, no le toca siempre al mismo.',
    section: 'reparto',
    audience: 'manager',
    keywords: ['automático', 'repartir', 'turno', 'rotación'],
  },

  // ─── Entregas y plazos ──────────────────────────────────────
  {
    id: 'entregar-reversible',
    title: 'Entregar se puede deshacer',
    body: 'Con «Volver a pendiente», en el «⋯» de la ficha.',
    section: 'entregas',
    audience: 'todos',
    keywords: ['error', 'revertir', 'entregado'],
  },
  {
    id: 'puntos-urgencia',
    title: 'Los puntos de color son el tiempo que queda',
    body: 'Ámbar, menos de 48 h. Rojo, menos de 24. Rojo fijo, ya ha vencido.',
    section: 'entregas',
    audience: 'todos',
    keywords: ['atrasado', 'urgencia', 'plazo', 'deadline'],
  },

  // ─── Crear diseños ──────────────────────────────────────────
  {
    id: 'crear-desde-cualquier-sitio',
    // El id se queda aunque ya no sea «desde cualquier sitio»: es un ancla pública.
    title: 'Dónde se crean los diseños',
    body: 'En el móvil, con el «+» de abajo. En el ordenador, al entrar en la app o en Diseños.',
    section: 'taller',
    audience: 'todos',
    keywords: ['crear', 'nuevo', 'botón', 'móvil'],
  },

  // ─── Tu cuenta y este dispositivo ───────────────────────────
  {
    id: 'push-por-dispositivo',
    title: 'Los avisos se activan en cada dispositivo',
    body: 'Activarlos en el móvil no los activa en el portátil.',
    section: 'cuenta',
    audience: 'todos',
    keywords: ['push', 'notificaciones', 'permiso', 'navegador'],
  },
  {
    id: 'instalar-app',
    title: 'Se puede instalar como app',
    body: 'En Ajustes, apartado «Instalar».',
    section: 'cuenta',
    audience: 'todos',
    keywords: ['pwa', 'aplicación', 'pantalla de inicio', 'escritorio', 'standalone'],
  },
  {
    id: 'atajo-sidebar',
    title: '⌘B pliega la barra lateral',
    body: 'Control + B en Windows. Se queda como la dejes.',
    section: 'cuenta',
    audience: 'todos',
    keywords: ['atajo', 'teclado', 'sidebar', 'contraer', 'menú'],
  },
] as const;

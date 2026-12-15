/**
 * Saludos del dashboard — tono PHSPORT: directo, seguro, cálido. Sin chistes.
 *
 * Dos modos, según el caso de uso:
 *  - getDailyTemplate: DETERMINISTA por día y franja (mismo valor en server y
 *    cliente). Sirve de SEED inicial para no romper la hidratación.
 *  - pickRotatingTemplate: rota entre las variantes de la franja en cada carga
 *    (refresco o navegar-y-volver). Solo en cliente, tras la hidratación.
 * La franja horaria SIEMPRE manda: la rotación elige variante dentro de ella.
 */

const MORNING_GREETINGS = [
  'Buenos días, {name}',
  'Hola, {name}',
  '{name}, empieza el día',
  '¡Arriba, {name}!',
  'Día nuevo, {name}',
];

const AFTERNOON_GREETINGS = [
  'Buenas tardes, {name}',
  'Hola, {name}',
  '{name}, sigamos',
  '{name}, a tope',
  '{name}, buen ritmo',
];

const EVENING_GREETINGS = [
  'Buenas tardes, {name}',
  '{name}, última pasada',
  'Hola, {name}',
  '{name}, recta final',
  'Casi está, {name}',
];

const NIGHT_GREETINGS = [
  'Buenas noches, {name}',
  'Hola, {name}',
  '{name}, a descansar',
  'Modo noche, {name}',
];

type Slot = 'morning' | 'afternoon' | 'evening' | 'night';

function getSlot(hour: number): Slot {
  if (hour < 6) return 'night';
  if (hour < 12) return 'morning';
  if (hour < 19) return 'afternoon';
  if (hour < 22) return 'evening';
  return 'night';
}

/**
 * Tope de caracteres del saludo en móvil.
 *
 * El título comparte franja con la campana y el avatar, que se llevan ~104px a
 * la derecha. En un móvil de 390px quedan unos 240px, y a 24px en negrita eso da
 * para 18 caracteres largos. Pasado ese punto el saludo se corta con puntos
 * suspensivos, que es peor que no tenerlo.
 */
export const GREETING_MAX_CHARS_MOBILE = 18;

/** Ancho disponible para el saludo, cuando conviene medirlo. */
export interface GreetingFit {
  /** Nombre que se va a insertar: se mide el saludo ya montado, no la plantilla. */
  name: string;
  maxChars: number;
}

function getPool(slot: Slot, fit?: GreetingFit): string[] {
  const pool = (() => {
    switch (slot) {
      case 'morning':
        return MORNING_GREETINGS;
      case 'afternoon':
        return AFTERNOON_GREETINGS;
      case 'evening':
        return EVENING_GREETINGS;
      case 'night':
        return NIGHT_GREETINGS;
    }
  })();

  if (!fit) return pool;

  const quepan = pool.filter((t) => fillTemplate(t, fit.name).length <= fit.maxChars);
  // Un nombre muy largo podría no dejar ninguno en pie. Antes que quedarnos sin
  // saludo, preferimos uno que se corte: la franja horaria nunca se queda muda.
  return quepan.length > 0 ? quepan : pool;
}

function fillTemplate(template: string, name: string): string {
  if (!name) {
    return template
      .replace(', {name}', '')
      .replace('{name}, ', '')
      .replace('{name}', '');
  }
  return template.replace('{name}', name);
}

/**
 * Plantilla determinista del día (misma en server y cliente): SEED inicial para
 * pintar algo coherente antes de que el cliente rote, sin mismatch de hidratación.
 */
export function getDailyTemplate(now: Date = new Date()): string {
  const pool = getPool(getSlot(now.getHours()));
  const dayIndex = Math.floor(now.getTime() / 86_400_000);
  return pool[dayIndex % pool.length];
}

/**
 * Escoge una plantilla al azar dentro de la franja horaria actual, evitando
 * `avoid` (la última mostrada) para que no se repita en cargas consecutivas.
 * Llamar SOLO en cliente, tras la hidratación: usa aleatoriedad no determinista.
 */
export function pickRotatingTemplate(
  avoid: string | null,
  now: Date = new Date(),
  rng: () => number = Math.random,
  fit?: GreetingFit,
): string {
  const pool = getPool(getSlot(now.getHours()), fit);
  const candidates = avoid && pool.length > 1 ? pool.filter((t) => t !== avoid) : pool;
  const choices = candidates.length > 0 ? candidates : pool;
  return choices[Math.floor(rng() * choices.length)];
}

/** Rellena {name} en una plantilla (combina con get*Template / pickRotatingTemplate). */
export function fillGreeting(template: string, name: string): string {
  return fillTemplate(template, name);
}

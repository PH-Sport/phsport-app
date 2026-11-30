/**
 * Minúsculas y sin tildes (NFD), para comparar nombres de forma robusta. Lo usan
 * el buscador y el aviso de duplicados del campograma y el autocompletado de
 * jugadores. Nació con el agente de alta de diseños, que se retiró el 2026-11-16.
 */
export function normalizeName(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/**
 * Qué se puede ofrecer para instalar la app en este navegador:
 * - `installed`: ya corre instalada (standalone); no hay nada que ofrecer.
 * - `prompt`: Chrome/Edge/Android dieron su evento y el botón «Instalar» abre
 *   el diálogo del propio navegador.
 * - `ios`: Safari de iPhone/iPad, que no tiene evento: se explica el gesto
 *   (Compartir → «Añadir a inicio»).
 * - `manual`: el resto (Firefox, Safari de Mac, o Chrome antes de dar el
 *   evento): solo se puede indicar dónde está en el menú del navegador.
 */
export type InstallMode = 'installed' | 'prompt' | 'ios' | 'manual';

export function installModeFor({
  standalone,
  ios,
  canPrompt,
}: {
  standalone: boolean;
  ios: boolean;
  canPrompt: boolean;
}): InstallMode {
  if (standalone) return 'installed';
  if (canPrompt) return 'prompt';
  if (ios) return 'ios';
  return 'manual';
}

/**
 * El aviso de Inicio sale una sola vez (Mario, P2.3 de la auditoría de cierre,
 * 2026-12-04), y solo cuando hay algo concreto que hacer: con `manual` no
 * habría instrucción clara que dar, y eso queda para la fila de Ajustes.
 */
export function shouldShowInstallNotice({ mode, seen }: { mode: InstallMode; seen: boolean }): boolean {
  return !seen && (mode === 'prompt' || mode === 'ios');
}

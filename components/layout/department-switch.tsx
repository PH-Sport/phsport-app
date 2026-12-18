'use client';

import { SegmentedControl } from 'mochi-ui';
import { useViewAs } from '@/lib/auth/view-as-context';
import type { Department } from '@/lib/utils/access';

/** Cómo se llama cada departamento en el selector: Mario dice Marketing, no «creativo». */
export const DEPARTMENT_LABEL: Record<Department, string> = {
  creativo: 'Marketing',
  agentes: 'Agentes',
};

const OPTIONS = (['creativo', 'agentes'] as const).map((value) => ({ value, label: DEPARTMENT_LABEL[value] }));

/**
 * Marketing | Agentes, para quien trabaja en los dos (Mario, 2026-12-18): la barra
 * enseña un departamento cada vez y aquí se elige cuál. No da ni quita permisos: solo
 * cambia lo que se ve. Sin vista que elegir (un solo departamento) no se pinta.
 *
 * En el móvil va en la hoja del perfil; en el ordenador, encima del perfil, y con la
 * barra plegada, dentro de su menú. `onChange` cierra lo que lo contenga antes de ir.
 */
export function DepartmentSwitch({ onChange }: { onChange?: () => void }) {
  const { devView, chooseDevView } = useViewAs();
  if (!devView) return null;
  return (
    <SegmentedControl
      aria-label="Departamento"
      options={OPTIONS}
      value={devView}
      onValueChange={(v) => {
        if (v === devView) return;
        onChange?.();
        chooseDevView(v as Department);
      }}
    />
  );
}

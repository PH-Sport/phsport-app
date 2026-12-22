'use client';

import { useState } from 'react';
import { Button } from 'mochi-ui';
import { Plus } from 'lucide-react';
import { CreateDesignDialog } from '@/components/features/designs/design-windows';
import type { Design } from '@/lib/types/design';

interface CreateDesignButtonProps {
  /** Diseño a editar (modo edición) */
  editDesign?: Design | null;
  /** Callback cuando se crea/edita un diseño */
  onDesignCreated: () => void;
  /** Variante del botón */
  variant?: 'accent' | 'surface';
  /** Clases del envoltorio, no del botón: las de Mochi ganarían a un `hidden` (ver
      `.claude/rules/componentes-ui.md`). */
  className?: string;
  /** Semana actualmente visible en la página (para avisar si un diseño cae fuera) */
  activeWeekStart?: Date;
  activeWeekEnd?: Date;
}

export function CreateDesignButton({
  editDesign = null,
  onDesignCreated,
  variant = 'accent',
  className,
  activeWeekStart,
  activeWeekEnd,
}: CreateDesignButtonProps) {
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <>
      <div className={className}>
        <Button variant={variant} icon={<Plus className="h-4 w-4" />} onClick={() => setDialogOpen(true)}>
          {editDesign ? 'Editar Diseño' : 'Crear Diseños'}
        </Button>
      </div>

      <CreateDesignDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onDesignCreated={onDesignCreated}
        design={editDesign}
        activeWeekStart={activeWeekStart}
        activeWeekEnd={activeWeekEnd}
      />
    </>
  );
}

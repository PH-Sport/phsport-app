'use client';

import { lazyWindow } from '@/components/ui/lazy-window';

/**
 * La ficha de un diseño y la ventana de crear, aparte del código de cada página: entre
 * las dos son una quinta parte de lo que bajaba para ver una lista. Las páginas las
 * importan de aquí y no de su archivo, o volverían a viajar con ellas.
 */
export const DesignDetailSheet = lazyWindow(() =>
  import('./design-detail-sheet').then((m) => m.DesignDetailSheet)
);

export const CreateDesignDialog = lazyWindow(() =>
  import('./dialogs/create-design-dialog').then((m) => m.CreateDesignDialog)
);

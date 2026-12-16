'use client';

import { useCampograma } from '@/components/features/campograma/campograma-context';
import { Pitch } from '@/components/features/campograma/pitch';

/** Campo: las once demarcaciones de la categoría elegida. Lo común está en el layout. */
export default function CampoPage() {
  const { inCategory, query, openDetail } = useCampograma();
  return (
    <Pitch
      players={inCategory}
      query={query}
      onOpenPosition={(position) => openDetail({ kind: 'position', position })}
    />
  );
}

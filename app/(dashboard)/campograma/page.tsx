'use client';

import { useCampograma } from '@/components/features/campograma/campograma-context';
import { PageTransition } from '@/components/ui/page-transition';
import { Pitch } from '@/components/features/campograma/pitch';

/** Campo: las once demarcaciones de la categoría elegida. Lo común está en el layout. */
export default function CampoPage() {
  const { inCategory, query, openDetail } = useCampograma();
  return (
    <PageTransition entrance={false} route loading={false} skeleton={null}>
      <Pitch
        players={inCategory}
        query={query}
        onOpenPosition={(position) => openDetail({ kind: 'position', position })}
      />
    </PageTransition>
  );
}

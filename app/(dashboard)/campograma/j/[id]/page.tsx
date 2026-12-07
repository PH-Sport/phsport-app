'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useCampograma } from '@/components/features/campograma/campograma-context';
import { Pitch } from '@/components/features/campograma/pitch';

/**
 * El enlace propio de un jugador (P4.7 de la auditoría de cierre, 2026-12-04):
 * abre su categoría en el Campo con su ficha encima. Es una puerta, no una vista:
 * en cuanto encarga abrir la ficha, la dirección vuelve a /campograma, y la ficha
 * sigue abierta porque vive en el layout. Así cerrarla no deja en la barra el
 * enlace de alguien que ya no se está mirando. Quien no es de Agentes no llega
 * aquí: la puerta del panel le dice que no tiene acceso.
 */
export default function PlayerLinkPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { inCategory, query, openDetail, openPlayerLink } = useCampograma();

  useEffect(() => {
    openPlayerLink(decodeURIComponent(id));
    router.replace('/campograma', { scroll: false });
  }, [id, openPlayerLink, router]);

  // Lo mismo que el Campo, para que no parpadee mientras la dirección cambia.
  return (
    <Pitch
      players={inCategory}
      query={query}
      onOpenPosition={(position) => openDetail({ kind: 'position', position })}
    />
  );
}

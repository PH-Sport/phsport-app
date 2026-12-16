'use client';

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { useMarket } from '@/lib/hooks/use-market';
import { marketClubLabel, phPlayerMarket } from '@/lib/utils/mercado';
import type { PortfolioPlayer } from '@/lib/utils/campograma';

/**
 * Lo que el Mercado dice de un jugador de PH: si está en el mercado y por qué, cuántos
 * clubes buscan su posición y a qué clubes se le ha ofrecido. Solo lee; ponerlo,
 * ofrecerlo y quitarlo se hace en /mercado.
 *
 * Fuera del mercado no se cuentan los clubes que buscan su posición: no se va a mover,
 * y el número invitaría a ofrecerlo. Lo ofrecido sí sale, como historial.
 *
 * Si el Mercado no carga, no se pinta nada: la ficha no debe romperse ni ensuciarse
 * por un bloque secundario. Pero solo si no hay nada cargado: si lo que falla es una
 * recarga (al volver a la app sin cobertura), se sigue enseñando lo último, como hace
 * la página del Mercado (Minor 6 de la revisión final).
 */
export function MarketBlock({ player }: { player: PortfolioPlayer }) {
  const { clubs, needs, offers, phPlayers, loaded } = useMarket();
  if (!loaded) return null;

  const { listing, seeking, offeredTo } = phPlayerMarket(player, phPlayers, needs, offers, clubs);
  const clubOf = new Map(clubs.map((c) => [c.id, c]));
  // Una necesidad cuyo club ya no esté (no debería pasar) se omite en vez de pintar un hueco.
  const offered = offeredTo.flatMap((n) => {
    const club = clubOf.get(n.clubId);
    return club ? [club] : [];
  });
  // Un club con varias necesidades ofrecidas sale una sola vez.
  const offeredClubs = offered.filter((c, i) => offered.findIndex((o) => o.id === c.id) === i);
  const seekingClubs = new Set(seeking.map((n) => n.clubId)).size;

  return (
    <section data-market-block className="mt-6 border-t border-border pt-4">
      <h3 className="mb-3 text-eyebrow text-muted-foreground">Mercado</h3>
      {listing ? (
        <>
          <p className="text-sm font-medium">En el mercado</p>
          {listing.notes && <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{listing.notes}</p>}
          <p className="mt-2 text-sm">
            {seekingClubs === 0
              ? 'Ningún club busca su posición ahora.'
              : seekingClubs === 1
                ? '1 club busca su posición'
                : `${seekingClubs} clubes buscan su posición`}
          </p>
          {/* Su panel del Mercado: ahí están esos clubes y desde ahí se le ofrece. Sin
              esto, con nada ofrecido el bloque no llevaba a ninguna parte (Minor 3 de la
              revisión final). Es el mismo enlace que el panel hace al revés, hacia su ficha. */}
          <Link
            href={`/mercado?ph=${player.id}`}
            className="-ml-2 mt-1 inline-flex items-center gap-0.5 rounded-md px-2 py-2 text-sm font-medium underline-offset-2 transition-colors hover:bg-accent hover:underline"
          >
            Ver en el Mercado
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </Link>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">No está en el mercado.</p>
      )}
      {offeredClubs.length > 0 && (
        <>
          <h4 className="mb-1.5 mt-4 text-eyebrow text-muted-foreground">Ofrecido a</h4>
          <ul className="space-y-1">
            {offeredClubs.map((c) => (
              <li key={c.id} className="text-sm">
                <Link href={`/mercado?club=${c.id}`} className="font-medium underline-offset-2 hover:underline">
                  {marketClubLabel(c)}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

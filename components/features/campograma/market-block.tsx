'use client';

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { useMarket } from '@/lib/hooks/use-market';
import { marketClubLabel, offersOf, peopleOf, seekingClubs } from '@/lib/utils/mercado';
import type { PortfolioPlayer } from '@/lib/utils/campograma';

/**
 * Lo que el Mercado dice de un jugador de PH: cuántos clubes buscan su posición y a cuáles
 * se le ha ofrecido. Solo lee; ofrecerlo se hace en /mercado.
 *
 * Si el Mercado no carga, no se pinta nada: la ficha no debe romperse ni ensuciarse
 * por un bloque secundario. Pero solo si no hay nada cargado: si lo que falla es una
 * recarga (al volver a la app sin cobertura), se sigue enseñando lo último, como hace
 * la página del Mercado (Minor 6 de la revisión final).
 */
export function MarketBlock({ player }: { player: PortfolioPlayer }) {
  const { clubs, needs, offers, loaded } = useMarket();
  if (!loaded) return null;

  const [person] = peopleOf([player], []);
  const seeking = seekingClubs(person, needs, clubs, offers).filter((s) => s.offer === null).length;
  const offered = offersOf(person.target, needs, clubs, offers).map((o) => o.club);
  // Un club con varias necesidades ofrecidas sale una sola vez.
  const offeredClubs = offered.filter((c, i) => offered.findIndex((o) => o.id === c.id) === i);

  return (
    <section data-market-block className="mt-6 border-t border-border pt-4">
      <h3 className="mb-3 text-eyebrow text-muted-foreground">Mercado</h3>
      <p className="text-sm">
        {seeking === 0
          ? offeredClubs.length > 0
            ? 'Ningún club más busca su posición ahora.'
            : 'Ningún club busca su posición ahora.'
          : seeking === 1
            ? '1 club busca su posición'
            : `${seeking} clubes buscan su posición`}
      </p>
      {/* Su panel del Mercado: ahí están esos clubes y desde ahí se le ofrece. */}
      <Link
        href={`/mercado?ph=${player.id}`}
        className="-ml-2 mt-1 inline-flex items-center gap-0.5 rounded-md px-2 py-2 text-sm font-medium underline-offset-2 transition-colors hover:bg-accent hover:underline"
      >
        Ver en el Mercado
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
      </Link>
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

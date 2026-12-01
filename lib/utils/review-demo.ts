/**
 * Demostración del feed de revisión, para enseñárselo al equipo (pedido de Mario,
 * 2026-12-01). Se abre con `/revision?demo=1`.
 *
 * Son diseños inventados que no existen en la base. Votarlos no guarda nada ni
 * avisa a nadie, y cada uno vuelve al final de la fila al votarlo: la ronda no se
 * acaba nunca. Las imágenes se dibujan aquí, en SVG, porque el repo es público y no
 * puede llevar diseños de verdad, con caras y nombres de jugadores.
 */

import type { DesignType } from '@/lib/types/design';
import type { ReviewFeedItem, ReviewVote } from '@/lib/types/review';

export const DEMO_PARAM = 'demo';

interface DemoSample {
  title: string;
  player: string;
  type: DesignType;
  match_home: string | null;
  match_away: string | null;
  details: string | null;
  /** Lo que se lee en grande en el cartel. */
  headline: string;
  colors: [string, string];
  votes: ReviewVote[];
}

const VOTE_TIME = '2026-12-01T09:00:00.000Z';

const SAMPLES: DemoSample[] = [
  {
    title: 'Matchday jornada 14',
    player: 'Jugador de ejemplo',
    type: 'matchday',
    match_home: 'Atlético Muestra',
    match_away: 'Club Ejemplo',
    details: null,
    headline: 'MATCHDAY',
    colors: ['#1d4ed8', '#0b1220'],
    votes: [],
  },
  {
    title: 'Fichaje de verano',
    player: 'Delantero de ejemplo',
    type: 'fichaje',
    match_home: null,
    match_away: null,
    details: 'Con el escudo nuevo del club.',
    headline: 'FICHAJE',
    colors: ['#b91c1c', '#1a0b0b'],
    votes: [
      {
        reviewer_id: 'demo-revisor-1',
        reviewer_name: 'Revisor de ejemplo',
        reviewer_avatar: null,
        verdict: 'approve',
        reasons: [],
        note: null,
        updated_at: VOTE_TIME,
      },
    ],
  },
  {
    title: 'Cumpleaños',
    player: 'Portero de ejemplo',
    type: 'cumpleanos',
    match_home: null,
    match_away: null,
    details: null,
    headline: 'FELICIDADES',
    colors: ['#7c3aed', '#140a24'],
    votes: [
      {
        reviewer_id: 'demo-revisor-2',
        reviewer_name: 'Otra revisora',
        reviewer_avatar: null,
        verdict: 'changes',
        reasons: ['cara'],
        note: 'La cara no termina de cuadrar con el cuello.',
        updated_at: VOTE_TIME,
      },
    ],
  },
  {
    title: 'Convocatoria con la selección',
    player: 'Centrocampista de ejemplo',
    type: 'convocatoria',
    match_home: null,
    match_away: null,
    details: null,
    headline: 'CONVOCADO',
    colors: ['#047857', '#06140f'],
    votes: [],
  },
  {
    title: 'Debut en primera',
    player: 'Lateral de ejemplo',
    type: 'debut',
    match_home: null,
    match_away: null,
    details: null,
    headline: 'DEBUT',
    colors: ['#c2410c', '#1c0d05'],
    votes: [],
  },
];

function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Un cartel de 1080 × 1350 (el formato de los diseños) como imagen en línea. */
export function demoPoster(sample: Pick<DemoSample, 'headline' | 'player' | 'colors'>, subtitle: string): string {
  const [from, to] = sample.colors;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
<defs><linearGradient id="g" x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>
<rect width="1080" height="1350" fill="url(#g)"/>
<circle cx="540" cy="560" r="250" fill="#ffffff" fill-opacity="0.10"/>
<circle cx="540" cy="470" r="110" fill="#ffffff" fill-opacity="0.22"/>
<path d="M330 790c30-150 130-220 210-220s180 70 210 220z" fill="#ffffff" fill-opacity="0.22"/>
<text x="540" y="1010" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="128" font-weight="800" fill="#ffffff" letter-spacing="4">${escapeXml(sample.headline)}</text>
<text x="540" y="1090" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="46" font-weight="600" fill="#ffffff" fill-opacity="0.9">${escapeXml(sample.player)}</text>
<text x="540" y="1150" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="36" fill="#ffffff" fill-opacity="0.7">${escapeXml(subtitle)}</text>
<text x="540" y="1290" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="28" fill="#ffffff" fill-opacity="0.5" letter-spacing="6">DISEÑO DE EJEMPLO</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** El ejemplo `index` en su vuelta `round`: cada vuelta lleva ids nuevos, para que la tarjeta entre como nueva. */
function demoItem(index: number, round: number, now: number): ReviewFeedItem {
  const s = SAMPLES[index];
  const subtitle = s.match_home && s.match_away ? `${s.match_home} vs ${s.match_away}` : 'PHSPORT';
  const image = demoPoster(s, subtitle);
  return {
    design: {
      id: `demo-${index}-${round}`,
      title: s.title,
      player: s.player,
      type: s.type,
      match_home: s.match_home,
      match_away: s.match_away,
      details: s.details,
      deadline_at: new Date(now + (index + 1) * DAY_MS).toISOString(),
      designer_id: null,
      review_status: 'pending',
    },
    designer_name: null,
    designer_avatar: null,
    version: {
      id: `demo-v-${index}-${round}`,
      version: 1,
      mime_type: 'image/png',
      width: 1080,
      height: 1350,
      size_bytes: null,
      created_at: new Date(now).toISOString(),
      uploaded_by: null,
      preview_url: image,
      original_url: image,
    },
    votes: s.votes,
  };
}

/** La fila de la demostración, desde el principio. */
export function buildDemoFeed(now: number): ReviewFeedItem[] {
  return SAMPLES.map((_, i) => demoItem(i, 0, now));
}

/**
 * Tras votar un ejemplo, sale de la cabeza y vuelve al final con ids nuevos: la
 * fila nunca se vacía. Si el id no es de la fila, la deja como estaba.
 */
export function requeueDemo(feed: ReviewFeedItem[], designId: string, now: number): ReviewFeedItem[] {
  const voted = feed.find((i) => i.design.id === designId);
  const match = /^demo-(\d+)-(\d+)$/.exec(designId);
  if (!voted || !match) return feed;
  const [, index, round] = match;
  return [...feed.filter((i) => i !== voted), demoItem(Number(index), Number(round) + 1, now)];
}

/**
 * Minigames: three short games that pay out banner tickets. The first few plays of
 * each game every day pay; after that it is free practice.
 */
import { shuffled } from './random';
import { Rng } from './rules';
import { ArcadeData } from './types';

export type GameId = 'stop' | 'pairs' | 'echo';

export interface GameInfo {
  id: GameId;
  name: string;
  blurb: string;
  icon: string;
  /** Scores that earn one and two tickets. */
  tiers: readonly [number, number];
  scoreLabel: string;
}

export const GAMES: GameInfo[] = [
  {
    id: 'stop',
    name: 'skill stop',
    blurb: 'stop the marker inside the zone. five tries, and it speeds up.',
    icon: 'target',
    tiers: [3, 5],
    scoreLabel: 'hits',
  },
  { id: 'pairs', name: 'pair up', blurb: 'find all six pairs in as few flips as you can.', icon: 'cards', tiers: [40, 70], scoreLabel: 'points' },
  { id: 'echo', name: 'echo grid', blurb: 'watch the pads light up, then repeat the order.', icon: 'grid', tiers: [4, 7], scoreLabel: 'rounds' },
];

/** Plays of each game that pay tickets, per day. */
export const PAID_PLAYS = 2;

export function gameById(id: string | undefined): GameInfo | undefined {
  return GAMES.find((g) => g.id === id);
}

export function ticketsFor(game: GameInfo, score: number): 0 | 1 | 2 {
  if (score >= game.tiers[1]) return 2;
  return score >= game.tiers[0] ? 1 : 0;
}

export function playsToday(data: ArcadeData, game: GameId, day: string): number {
  return data.playDay === day ? (data.playsToday[game] ?? 0) : 0;
}

export function paidPlaysLeft(data: ArcadeData, game: GameId, day: string): number {
  return Math.max(0, PAID_PLAYS - playsToday(data, game, day));
}

/** Records a finished game: counts the play, keeps the best score and pays any tickets. */
export function recordPlay(data: ArcadeData, game: GameInfo, score: number, day: string): { data: ArcadeData; tickets: number; best: boolean } {
  const plays = data.playDay === day ? data.playsToday : {};
  const paid = (plays[game.id] ?? 0) < PAID_PLAYS;
  const tickets = paid ? ticketsFor(game, score) : 0;
  const previous = data.bestScores[game.id] ?? 0;
  return {
    tickets,
    best: score > previous,
    data: {
      ...data,
      playDay: day,
      playsToday: { ...plays, [game.id]: (plays[game.id] ?? 0) + 1 },
      bestScores: { ...data.bestScores, [game.id]: Math.max(previous, score) },
      tickets: data.tickets + tickets,
    },
  };
}

// ---- skill stop ---------------------------------------------------------------

export const STOP_ROUNDS = 5;

/** The target zone for a round, as fractions of the bar. It narrows every round. */
export function stopZone(round: number, rng: Rng): { start: number; width: number } {
  const width = 0.26 - round * 0.035;
  return { start: 0.05 + rng() * (0.9 - width), width };
}

/** How long the marker takes to cross the bar once, in ms. It gets quicker every round. */
export function stopPeriod(round: number): number {
  return 1500 - round * 170;
}

/** Where the marker is (0–1) after `elapsed` ms: it sweeps back and forth. */
export function markerAt(elapsed: number, round: number): number {
  const phase = (elapsed / stopPeriod(round)) % 2;
  return phase <= 1 ? phase : 2 - phase;
}

export function isHit(position: number, zone: { start: number; width: number }): boolean {
  return position >= zone.start && position <= zone.start + zone.width;
}

// ---- pair up ------------------------------------------------------------------

export const PAIR_ICONS = ['sword', 'shield', 'heart', 'star', 'key-variant', 'lightning-bolt', 'ghost', 'skull', 'crown', 'diamond-stone'];
export const PAIR_COUNT = 6;

/** Twelve face-down cards: six icons, two of each, in a random order. */
export function dealPairs(rng: Rng): string[] {
  const icons = shuffled(PAIR_ICONS, rng).slice(0, PAIR_COUNT);
  return shuffled([...icons, ...icons], rng);
}

/** 100 for a perfect memory (six turns); six points off for every extra turn. */
export function pairsScore(turns: number): number {
  return Math.max(0, 100 - Math.max(0, turns - PAIR_COUNT) * 6);
}

// ---- echo grid ----------------------------------------------------------------

export const ECHO_PADS = 9;

/** Extends the sequence by one pad, never the same pad twice in a row. */
export function extendEcho(sequence: number[], rng: Rng): number[] {
  let next = Math.floor(rng() * ECHO_PADS);
  if (next === sequence[sequence.length - 1]) next = (next + 1 + Math.floor(rng() * (ECHO_PADS - 1))) % ECHO_PADS;
  return [...sequence, next];
}

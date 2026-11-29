/**
 * Banner pulls. The rules are the ones the big pull-based games made familiar:
 * a small base chance at the top tier, a pity counter that guarantees it, a featured
 * item that you either win or are promised next time, a guaranteed mid-tier item in
 * every ten pulls, and sparks that buy the featured item outright. Every number here
 * is shown to the player on the banner screen.
 */
import { parseDayKey } from '@/game/dates';

import { MAX_RANK, Relic, relicById, relicsOf, Stars } from './relics';
import { Rng } from './rules';
import { ArcadeData } from './types';

/** Chance of a five-star on a pull that is not yet in soft pity. */
export const BASE_5 = 0.008;
/** From this pull since the last five-star, the chance climbs every pull. */
export const SOFT_PITY_FROM = 61;
export const SOFT_PITY_STEP = 0.08;
/** A five-star is certain on this pull at the latest. */
export const HARD_PITY = 75;
export const BASE_4 = 0.06;
/** A four-star or better is certain within this many pulls. */
export const PITY_4 = 10;
/** Chance a five-star is the featured one, when it is not already promised. */
export const FEATURED_5 = 0.5;
export const FEATURED_4 = 0.5;
/** One spark per pull; this many buys the featured five-star. */
export const SPARK_COST = 120;
export const TICKET_PRICE = 20;
/** Shards paid when a relic is already at its top rank. */
export const OVERFLOW_SHARDS: Record<Stars, number> = { 3: 2, 4: 20, 5: 150 };

export interface Banner {
  /** Changes every week. */
  id: string;
  featured: Relic;
  featured4: Relic[];
  /** Last day (YYYY-MM-DD is not needed; days left is what the screen shows). */
  daysLeft: number;
}

const DAY_MS = 86_400_000;

/** The banner running on a given day. It rotates every seven days, in a fixed order. */
export function bannerFor(day: string): Banner {
  const dayNumber = Math.floor(parseDayKey(day).getTime() / DAY_MS);
  const week = Math.floor(dayNumber / 7);
  const fives = relicsOf(5);
  const fours = relicsOf(4);
  return {
    id: `week-${week}`,
    featured: fives[week % fives.length],
    featured4: [fours[(week * 2) % fours.length], fours[(week * 2 + 1) % fours.length]],
    daysLeft: 7 - (dayNumber % 7),
  };
}

/** Chance of a five-star on the next pull, given pulls since the last one. */
export function chanceOf5(pity: number): number {
  const pull = pity + 1;
  if (pull >= HARD_PITY) return 1;
  if (pull < SOFT_PITY_FROM) return BASE_5;
  return Math.min(1, BASE_5 + (pull - SOFT_PITY_FROM + 1) * SOFT_PITY_STEP);
}

export interface PullResult {
  relic: Relic;
  /** Rank after this pull (1 for a first copy). */
  rank: number;
  isNew: boolean;
  featured: boolean;
  /** Shards paid because the relic was already at top rank. */
  shards: number;
}

const pick = <T>(list: T[], rng: Rng): T => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];

function addCopy(relics: Record<string, number>, relic: Relic): { rank: number; isNew: boolean; shards: number } {
  const owned = relics[relic.id] ?? 0;
  if (owned >= MAX_RANK) return { rank: MAX_RANK, isNew: false, shards: OVERFLOW_SHARDS[relic.stars] };
  relics[relic.id] = owned + 1;
  return { rank: owned + 1, isNew: owned === 0, shards: 0 };
}

/** One pull against a banner. Returns the new state; does not touch tickets. */
export function pullOnce(data: ArcadeData, banner: Banner, rng: Rng): { data: ArcadeData; result: PullResult } {
  const relics = { ...data.relics };
  let { pity5, pity4, promised } = data;
  let relic: Relic;
  let featured = false;

  if (rng() < chanceOf5(pity5)) {
    featured = promised || rng() < FEATURED_5;
    relic = featured
      ? banner.featured
      : pick(
          relicsOf(5).filter((x) => x.id !== banner.featured.id),
          rng
        );
    // Missing the featured item promises it for the next five-star.
    promised = !featured;
    pity5 = 0;
    pity4 = 0;
  } else if (pity4 + 1 >= PITY_4 || rng() < BASE_4) {
    featured = rng() < FEATURED_4;
    const featuredIds = new Set(banner.featured4.map((x) => x.id));
    relic = featured
      ? pick(banner.featured4, rng)
      : pick(
          relicsOf(4).filter((x) => !featuredIds.has(x.id)),
          rng
        );
    pity5 += 1;
    pity4 = 0;
  } else {
    relic = pick(relicsOf(3), rng);
    pity5 += 1;
    pity4 += 1;
  }

  const copy = addCopy(relics, relic);
  return {
    result: { relic, featured, ...copy },
    data: { ...data, relics, pity5, pity4, promised, pulls: data.pulls + 1, sparks: data.sparks + 1, shards: data.shards + copy.shards },
  };
}

/** Spends tickets on one or ten pulls. */
export function pull(data: ArcadeData, banner: Banner, count: 1 | 10, rng: Rng): { data: ArcadeData; results: PullResult[] } | 'no-tickets' {
  if (data.tickets < count) return 'no-tickets';
  let next: ArcadeData = { ...data, tickets: data.tickets - count };
  const results: PullResult[] = [];
  for (let i = 0; i < count; i += 1) {
    const step = pullOnce(next, banner, rng);
    next = step.data;
    results.push(step.result);
  }
  return { data: next, results };
}

/** Trades sparks for the featured five-star. */
export function claimSpark(data: ArcadeData, banner: Banner): { data: ArcadeData; result: PullResult } | 'no-sparks' {
  if (data.sparks < SPARK_COST) return 'no-sparks';
  const relics = { ...data.relics };
  const copy = addCopy(relics, banner.featured);
  return {
    result: { relic: banner.featured, featured: true, ...copy },
    data: { ...data, relics, sparks: data.sparks - SPARK_COST, shards: data.shards + copy.shards },
  };
}

export function buyTicket(data: ArcadeData): ArcadeData {
  return data.shards < TICKET_PRICE ? data : { ...data, shards: data.shards - TICKET_PRICE, tickets: data.tickets + 1 };
}

/** One free ticket a day for everyone. */
export function canClaimFreeTicket(data: ArcadeData, today: string): boolean {
  return data.lastFreeTicket !== today;
}

export function claimFreeTicket(data: ArcadeData, today: string): ArcadeData {
  return canClaimFreeTicket(data, today) ? { ...data, lastFreeTicket: today, tickets: data.tickets + 1 } : data;
}

export function ownedRelics(data: ArcadeData): { relic: Relic; rank: number }[] {
  return Object.entries(data.relics)
    .map(([id, rank]) => ({ relic: relicById(id), rank }))
    .filter((x): x is { relic: Relic; rank: number } => !!x.relic && x.rank > 0)
    .sort((a, b) => b.relic.stars - a.relic.stars || b.rank - a.rank || a.relic.name.localeCompare(b.relic.name));
}

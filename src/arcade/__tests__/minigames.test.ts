import glyphs from '@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/MaterialCommunityIcons.json';

import * as games from '../minigames';
import { seededRng } from '../random';
import { initialArcade } from '../rules';

const known = new Set(Object.keys(glyphs));
const [stop, pairs, echo] = games.GAMES;
const DAY = '2026-11-11';

describe('minigame list', () => {
  it('uses real icons and rising ticket tiers', () => {
    for (const game of games.GAMES) {
      expect(known.has(game.icon)).toBe(true);
      expect(game.tiers[1]).toBeGreaterThan(game.tiers[0]);
      expect(games.gameById(game.id)).toBe(game);
    }
    for (const icon of games.PAIR_ICONS) expect(known.has(icon)).toBe(true);
    expect(games.gameById('nope')).toBeUndefined();
  });
});

describe('rewards', () => {
  it('pays by score tier', () => {
    expect(games.ticketsFor(stop, 2)).toBe(0);
    expect(games.ticketsFor(stop, 3)).toBe(1);
    expect(games.ticketsFor(stop, 5)).toBe(2);
    expect(games.ticketsFor(pairs, 69)).toBe(1);
    expect(games.ticketsFor(echo, 9)).toBe(2);
  });

  it('pays the first plays of the day, then is practice only', () => {
    let data = initialArcade();
    const paid: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      const out = games.recordPlay(data, stop, 5, DAY);
      data = out.data;
      paid.push(out.tickets);
    }
    expect(paid).toEqual([2, 2, 0, 0]);
    expect(data.tickets).toBe(14);
    expect(games.paidPlaysLeft(data, 'stop', DAY)).toBe(0);
    expect(games.paidPlaysLeft(data, 'pairs', DAY)).toBe(games.PAID_PLAYS);
  });

  it('starts counting again the next day and keeps the best score', () => {
    let data = games.recordPlay(initialArcade(), echo, 6, DAY).data;
    data = games.recordPlay(data, echo, 3, DAY).data;
    expect(data.bestScores.echo).toBe(6);
    expect(games.paidPlaysLeft(data, 'echo', '2026-11-12')).toBe(games.PAID_PLAYS);
    const next = games.recordPlay(data, echo, 8, '2026-11-12');
    expect(next).toMatchObject({ tickets: 2, best: true });
    expect(next.data.playsToday).toEqual({ echo: 1 });
  });
});

describe('skill stop', () => {
  it('sweeps the marker back and forth across the bar', () => {
    const period = games.stopPeriod(0);
    expect(games.markerAt(0, 0)).toBe(0);
    expect(games.markerAt(period / 2, 0)).toBeCloseTo(0.5);
    expect(games.markerAt(period, 0)).toBeCloseTo(1);
    expect(games.markerAt(period * 1.5, 0)).toBeCloseTo(0.5);
    expect(games.markerAt(period * 2, 0)).toBeCloseTo(0);
  });

  it('narrows the zone and speeds up every round, staying on the bar', () => {
    const rng = seededRng(3);
    for (let round = 0; round < games.STOP_ROUNDS; round += 1) {
      const zone = games.stopZone(round, rng);
      expect(zone.start).toBeGreaterThanOrEqual(0);
      expect(zone.start + zone.width).toBeLessThanOrEqual(1);
      expect(zone.width).toBeGreaterThan(0.1);
      if (round > 0) {
        expect(zone.width).toBeLessThan(games.stopZone(round - 1, rng).width);
        expect(games.stopPeriod(round)).toBeLessThan(games.stopPeriod(round - 1));
      }
    }
    expect(games.isHit(0.5, { start: 0.4, width: 0.2 })).toBe(true);
    expect(games.isHit(0.61, { start: 0.4, width: 0.2 })).toBe(false);
  });
});

describe('pair up', () => {
  it('deals six pairs in a shuffled order', () => {
    const deck = games.dealPairs(seededRng(1));
    expect(deck).toHaveLength(12);
    const counts = new Map<string, number>();
    for (const icon of deck) counts.set(icon, (counts.get(icon) ?? 0) + 1);
    expect([...counts.values()]).toEqual(Array(6).fill(2));
    expect(games.dealPairs(seededRng(2))).not.toEqual(deck);
  });

  it('scores a perfect game 100 and takes points off for extra turns', () => {
    expect(games.pairsScore(6)).toBe(100);
    expect(games.pairsScore(11)).toBe(70);
    expect(games.pairsScore(16)).toBe(40);
    expect(games.pairsScore(60)).toBe(0);
  });
});

describe('echo grid', () => {
  it('grows by one pad a round and never repeats a pad back to back', () => {
    const rng = seededRng(9);
    let sequence: number[] = [];
    for (let i = 0; i < 200; i += 1) {
      sequence = games.extendEcho(sequence, rng);
      expect(sequence).toHaveLength(i + 1);
      const last = sequence[i];
      expect(last).toBeGreaterThanOrEqual(0);
      expect(last).toBeLessThan(games.ECHO_PADS);
      if (i > 0) expect(last).not.toBe(sequence[i - 1]);
    }
  });
});

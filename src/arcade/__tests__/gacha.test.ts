import glyphs from '@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/MaterialCommunityIcons.json';

import * as gacha from '../gacha';
import { seededRng } from '../random';
import { MAX_RANK, RELICS, relicsOf } from '../relics';
import { initialArcade } from '../rules';
import { ArcadeData } from '../types';

const known = new Set(Object.keys(glyphs));
const banner = gacha.bannerFor('2026-11-11');
const fresh = (over: Partial<ArcadeData> = {}): ArcadeData => ({ ...initialArcade(), ...over });
/** A generator that always returns the same number. */
const always = (n: number) => () => n;

describe('relics', () => {
  it('have unique ids, real icons, valid colours and all three tiers', () => {
    expect(new Set(RELICS.map((r) => r.id)).size).toBe(RELICS.length);
    for (const relic of RELICS) {
      expect(known.has(relic.icon)).toBe(true);
      for (const colour of relic.paint) expect(colour).toMatch(/^#[0-9A-F]{6}$/);
    }
    for (const stars of [3, 4, 5] as const) expect(relicsOf(stars).length).toBeGreaterThanOrEqual(8);
  });
});

describe('banner rotation', () => {
  it('stays the same all week and changes the week after', () => {
    const days = ['2026-11-12', '2026-11-13', '2026-11-14'].map(gacha.bannerFor);
    const ids = new Set(['2026-11-05', '2026-11-12', '2026-11-19', '2026-11-26'].map((d) => gacha.bannerFor(d).id));
    expect(ids.size).toBe(4);
    expect(days.filter((b) => b.id === days[0].id).length).toBeGreaterThanOrEqual(2);
  });

  it('features one five-star and two different four-stars, and counts down', () => {
    expect(banner.featured.stars).toBe(5);
    expect(banner.featured4.map((r) => r.stars)).toEqual([4, 4]);
    expect(banner.featured4[0].id).not.toBe(banner.featured4[1].id);
    expect(banner.daysLeft).toBeGreaterThanOrEqual(1);
    expect(banner.daysLeft).toBeLessThanOrEqual(7);
  });

  it('gets round to every five-star', () => {
    const seen = new Set<string>();
    for (let week = 0; week < relicsOf(5).length; week += 1) {
      const day = new Date(2026, 0, 1 + week * 7, 12);
      seen.add(gacha.bannerFor(`${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`).featured.id);
    }
    expect(seen.size).toBe(relicsOf(5).length);
  });
});

describe('pity', () => {
  it('keeps the base chance until soft pity, then climbs to a certainty', () => {
    expect(gacha.chanceOf5(0)).toBe(gacha.BASE_5);
    expect(gacha.chanceOf5(gacha.SOFT_PITY_FROM - 2)).toBe(gacha.BASE_5);
    expect(gacha.chanceOf5(gacha.SOFT_PITY_FROM - 1)).toBeCloseTo(gacha.BASE_5 + gacha.SOFT_PITY_STEP);
    expect(gacha.chanceOf5(gacha.HARD_PITY - 1)).toBe(1);
    for (let pity = 0; pity < gacha.HARD_PITY; pity += 1) expect(gacha.chanceOf5(pity + 1)).toBeGreaterThanOrEqual(gacha.chanceOf5(pity));
  });

  it('guarantees a five-star on the hard pity pull however unlucky the rolls', () => {
    const { data, result } = gacha.pullOnce(fresh({ pity5: gacha.HARD_PITY - 1 }), banner, always(0.999));
    expect(result.relic.stars).toBe(5);
    expect(data.pity5).toBe(0);
  });

  it('guarantees a four-star or better within ten pulls', () => {
    let data = fresh();
    const stars: number[] = [];
    for (let i = 0; i < gacha.PITY_4; i += 1) {
      const step = gacha.pullOnce(data, banner, always(0.999));
      data = step.data;
      stars.push(step.result.relic.stars);
    }
    expect(stars.slice(0, 9)).toEqual(Array(9).fill(3));
    expect(stars[9]).toBe(4);
    expect(data.pity4).toBe(0);
    expect(data.pity5).toBe(10);
  });

  it('promises the featured five-star after a missed 50/50', () => {
    // 0.6 wins the five-star at hard pity but loses the 50/50.
    const lost = gacha.pullOnce(fresh({ pity5: gacha.HARD_PITY - 1 }), banner, always(0.6));
    expect(lost.result.relic.stars).toBe(5);
    expect(lost.result.featured).toBe(false);
    expect(lost.result.relic.id).not.toBe(banner.featured.id);
    expect(lost.data.promised).toBe(true);

    const won = gacha.pullOnce({ ...lost.data, pity5: gacha.HARD_PITY - 1 }, banner, always(0.6));
    expect(won.result.relic.id).toBe(banner.featured.id);
    expect(won.data.promised).toBe(false);
  });

  it('never goes more than 150 pulls without the featured five-star', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const rng = seededRng(seed);
      let data = fresh();
      let since = 0;
      let worst = 0;
      for (let i = 0; i < 2000; i += 1) {
        const step = gacha.pullOnce(data, banner, rng);
        data = step.data;
        since += 1;
        if (step.result.relic.id === banner.featured.id) {
          worst = Math.max(worst, since);
          since = 0;
        }
      }
      expect(worst).toBeLessThanOrEqual(gacha.HARD_PITY * 2);
    }
  });

  it('lands near the expected overall five-star rate', () => {
    const rng = seededRng(2026);
    let data = fresh();
    const count = { 3: 0, 4: 0, 5: 0 };
    const pulls = 200_000;
    for (let i = 0; i < pulls; i += 1) {
      const step = gacha.pullOnce(data, banner, rng);
      data = { ...step.data, relics: {} }; // keep ranks from overflowing the counts
      count[step.result.relic.stars] += 1;
    }
    // Pity lifts the 0.8% base to roughly 1.7% over time; four-stars to roughly 12%.
    expect(count[5] / pulls).toBeGreaterThan(0.014);
    expect(count[5] / pulls).toBeLessThan(0.021);
    expect(count[4] / pulls).toBeGreaterThan(0.1);
    expect(count[4] / pulls).toBeLessThan(0.15);
  });
});

describe('pulling', () => {
  it('spends tickets, earns sparks and refuses without enough tickets', () => {
    const start = fresh({ tickets: 11 });
    const ten = gacha.pull(start, banner, 10, seededRng(7));
    if (ten === 'no-tickets') throw new Error('expected pulls');
    expect(ten.results).toHaveLength(10);
    expect(ten.results.some((r) => r.relic.stars >= 4)).toBe(true);
    expect(ten.data).toMatchObject({ tickets: 1, pulls: 10, sparks: 10 });
    expect(gacha.pull(ten.data, banner, 10, seededRng(7))).toBe('no-tickets');
    const one = gacha.pull(ten.data, banner, 1, seededRng(7));
    expect(one === 'no-tickets' ? -1 : one.data.tickets).toBe(0);
  });

  it('ranks up duplicates and pays shards once a relic is maxed', () => {
    const relic = relicsOf(3)[0];
    // 0.999 misses both rare tiers; the last roll (0) picks the first three-star.
    let data = fresh();
    const ranks: number[] = [];
    const rolls = [0.999, 0.999, 0];
    for (let i = 0; i < MAX_RANK + 1; i += 1) {
      let n = 0;
      const step = gacha.pullOnce({ ...data, pity4: 0 }, banner, () => rolls[n++ % rolls.length]);
      expect(step.result.relic.id).toBe(relic.id);
      data = step.data;
      ranks.push(step.result.rank);
      expect(step.result.isNew).toBe(i === 0);
    }
    expect(ranks).toEqual([1, 2, 3, 4, 5, 6, 6]);
    expect(data.relics[relic.id]).toBe(MAX_RANK);
    expect(data.shards).toBe(gacha.OVERFLOW_SHARDS[3]);
  });

  it('trades sparks for the featured five-star', () => {
    expect(gacha.claimSpark(fresh({ sparks: gacha.SPARK_COST - 1 }), banner)).toBe('no-sparks');
    const claimed = gacha.claimSpark(fresh({ sparks: gacha.SPARK_COST + 5 }), banner);
    if (claimed === 'no-sparks') throw new Error('expected a relic');
    expect(claimed.result.relic.id).toBe(banner.featured.id);
    expect(claimed.data.sparks).toBe(5);
    expect(claimed.data.relics[banner.featured.id]).toBe(1);
  });

  it('sells tickets for shards and gives one free a day', () => {
    expect(gacha.buyTicket(fresh({ shards: gacha.TICKET_PRICE - 1 })).tickets).toBe(10);
    expect(gacha.buyTicket(fresh({ shards: gacha.TICKET_PRICE }))).toMatchObject({ shards: 0, tickets: 11 });
    const claimed = gacha.claimFreeTicket(fresh(), '2026-11-11');
    expect(claimed.tickets).toBe(11);
    expect(gacha.claimFreeTicket(claimed, '2026-11-11').tickets).toBe(11);
    expect(gacha.claimFreeTicket(claimed, '2026-11-12').tickets).toBe(12);
  });

  it('lists owned relics best first', () => {
    const [a, b] = [relicsOf(3)[0], relicsOf(5)[0]];
    expect(gacha.ownedRelics(fresh({ relics: { [a.id]: 3, [b.id]: 1, 'relic:gone': 2 } })).map((x) => x.relic.id)).toEqual([b.id, a.id]);
  });
});

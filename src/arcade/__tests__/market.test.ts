import { CRATES } from '../crates';
import * as market from '../market';
import { dropValue, initialArcade } from '../rules';
import { ArcadeData, Drop } from '../types';

const DAY = '2026-11-11';
const NOW = new Date(2026, 10, 11, 12).getTime();
const HOUR = 3_600_000;
const rare = CRATES[0].items.find((i) => i.rarity === 'rare')!;
const drop = (uid: string, over: Partial<Drop> = {}): Drop => ({ uid, itemId: rare.id, crateId: CRATES[0].id, wear: 0.2, foil: false, at: NOW, ...over });
const fresh = (over: Partial<ArcadeData> = {}): ArcadeData => ({ ...initialArcade(), ...over });
const ok = (result: ArcadeData | market.MarketRefusal): ArcadeData => {
  if (typeof result === 'string') throw new Error(`refused: ${result}`);
  return result;
};

describe('prices', () => {
  it('values items above what they scrap for, so selling beats scrapping', () => {
    const d = drop('a');
    expect(market.dropMarketValue(d)).toBe(dropValue(d) * market.MARKET_MULTIPLE);
    expect(market.marketValue(rare, 0.05, true)).toBeGreaterThan(market.marketValue(rare, 0.05, false));
    expect(market.marketValue(rare, 0.05, false)).toBeGreaterThan(market.marketValue(rare, 0.9, false));
  });

  it('takes a tenth of the sale price, rounded in the seller’s favour', () => {
    expect(market.feeFor(100)).toBe(10);
    expect(market.feeFor(19)).toBe(1);
    expect(market.feeFor(9)).toBe(0);
  });

  it('gives a stable price history in a sensible band', () => {
    const history = market.priceHistory(rare, DAY);
    expect(history).toHaveLength(14);
    expect(market.priceHistory(rare, DAY)).toEqual(history);
    const base = market.marketValue(rare, 0.25, false);
    for (const price of history) {
      expect(price).toBeGreaterThanOrEqual(Math.floor(base * 0.75));
      expect(price).toBeLessThanOrEqual(Math.ceil(base * 1.3));
    }
  });
});

describe('the board', () => {
  it('shows the same offers all day and different ones tomorrow', () => {
    const today = market.houseOffers(DAY);
    expect(today).toHaveLength(market.BOARD_SIZE);
    expect(market.houseOffers(DAY)).toEqual(today);
    expect(market.houseOffers('2026-11-12').map((o) => `${o.item.id}:${o.price}`)).not.toEqual(today.map((o) => `${o.item.id}:${o.price}`));
  });

  it('only lists real items from crates anyone can open, at prices near their value', () => {
    for (const day of ['2026-11-11', '2026-11-12', '2026-12-25', '2027-02-01']) {
      for (const offer of market.houseOffers(day)) {
        const crate = CRATES.find((c) => c.id === offer.crateId)!;
        expect(crate.plus).toBeFalsy();
        expect(crate.items).toContain(offer.item);
        expect(offer.price).toBeGreaterThanOrEqual(1);
        expect(offer.price).toBeGreaterThanOrEqual(Math.floor(offer.value * 0.74));
        expect(offer.price).toBeLessThanOrEqual(Math.ceil(offer.value * 1.66));
        expect(offer.seller.length).toBeGreaterThan(0);
        expect(offer.note.length).toBeGreaterThan(0);
      }
    }
  });

  it('sells an offer once, for its price, into the inventory', () => {
    const offer = market.houseOffers(DAY)[0];
    expect(market.buyOffer(fresh({ shards: offer.price - 1 }), offer.id, DAY, NOW, 'u1')).toBe('no-shards');
    const bought = ok(market.buyOffer(fresh({ shards: offer.price + 7 }), offer.id, DAY, NOW, 'u1'));
    expect(bought.shards).toBe(7);
    expect(bought.inventory[0]).toMatchObject({ uid: 'u1', itemId: offer.item.id, wear: offer.wear, foil: offer.foil });
    expect(market.openOffers(bought, DAY)).toHaveLength(market.BOARD_SIZE - 1);
    expect(market.buyOffer({ ...bought, shards: 99999 }, offer.id, DAY, NOW, 'u2')).toBe('gone');
    // A new day brings a full board again.
    expect(market.openOffers(bought, '2026-11-12')).toHaveLength(market.BOARD_SIZE);
  });
});

describe('selling', () => {
  it('moves an item from the inventory to the market and back on cancel', () => {
    const start = fresh({ inventory: [drop('a'), drop('b')] });
    const listed = ok(market.listDrop(start, 'a', 60, NOW));
    expect(listed.inventory.map((d) => d.uid)).toEqual(['b']);
    expect(listed.listings).toEqual([{ drop: drop('a'), price: 60, listedAt: NOW }]);
    const cancelled = market.cancelListing(listed, 'a');
    expect(cancelled.listings).toEqual([]);
    expect(cancelled.inventory.map((d) => d.uid).sort()).toEqual(['a', 'b']);
    expect(market.cancelListing(cancelled, 'zzz')).toBe(cancelled);
  });

  it('refuses bad prices, unknown items and a full shop', () => {
    const start = fresh({ inventory: [drop('a')] });
    for (const price of [0, -5, 1.5, market.MAX_PRICE + 1, Number.NaN]) expect(market.listDrop(start, 'a', price, NOW)).toBe('bad-price');
    expect(market.listDrop(start, 'nope', 10, NOW)).toBe('not-found');
    const full = fresh({
      inventory: [drop('a')],
      listings: Array.from({ length: market.MAX_LISTINGS }, (_, i) => ({ drop: drop(`l${i}`), price: 10, listedAt: NOW })),
    });
    expect(market.listDrop(full, 'a', 10, NOW)).toBe('full');
  });

  it('sells cheap listings sooner than dear ones, and never the absurd', () => {
    const value = market.dropMarketValue(drop('a'));
    const at = (ratio: number) => market.sellDelayMs({ drop: drop('a'), price: Math.round(value * ratio), listedAt: NOW });
    expect(at(0.6)).toBeLessThan(0.5 * HOUR);
    expect(at(1)).toBeGreaterThan(0.5 * HOUR);
    expect(at(1)).toBeLessThan(1.6 * HOUR);
    expect(at(2)).toBeGreaterThan(8 * HOUR);
    expect(at(2)).toBeGreaterThan(at(1.5));
    expect(at(1.5)).toBeGreaterThan(at(1) * 0.9);
    expect(at(market.NO_SALE_ABOVE + 0.2)).toBe(Infinity);
    // The same listing always waits the same time.
    expect(at(1)).toBe(at(1));
  });

  it('pays out a sale, less the fee, once its buyer arrives', () => {
    const value = market.dropMarketValue(drop('a'));
    const listed = ok(market.listDrop(fresh({ inventory: [drop('a'), drop('b')], shards: 5 }), 'a', value, NOW));
    const listedBoth = ok(market.listDrop(listed, 'b', Math.round(value * 3), NOW));

    const early = market.settleListings(listedBoth, NOW + 60_000);
    expect(early.sold).toEqual([]);
    expect(early.data).toBe(listedBoth);

    const later = market.settleListings(listedBoth, NOW + 2 * HOUR);
    expect(later.sold).toHaveLength(1);
    expect(later.sold[0]).toMatchObject({ uid: 'a', price: value, fee: market.feeFor(value) });
    expect(later.data.shards).toBe(5 + value - market.feeFor(value));
    expect(later.data.listings.map((l) => l.drop.uid)).toEqual(['b']);
    expect(later.data.sales).toHaveLength(1);

    // The overpriced one is still there a month on.
    expect(market.settleListings(later.data, NOW + 30 * 24 * HOUR).sold).toEqual([]);
  });

  it('keeps only the most recent sales', () => {
    const drops = Array.from({ length: 5 }, (_, i) => drop(`s${i}`));
    let data = fresh({
      inventory: drops,
      sales: Array.from({ length: 19 }, (_, i) => ({ uid: `old${i}`, itemId: rare.id, foil: false, price: 1, fee: 0, at: i })),
    });
    for (const d of drops) data = ok(market.listDrop(data, d.uid, 1, NOW));
    const settled = market.settleListings(data, NOW + HOUR);
    expect(settled.sold).toHaveLength(5);
    expect(settled.data.sales).toHaveLength(20);
    expect(settled.data.sales[0].uid.startsWith('s')).toBe(true);
  });
});

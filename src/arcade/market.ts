/**
 * The trading post. Items are listed and bought for shards, with a seller's fee.
 *
 * There is no server, so the other side of every trade is a house trader: offers on
 * the board and buyers for the player's listings are generated on the device from
 * the date. Trading between real players needs an online service; the functions here
 * are the rules such a service would have to enforce.
 */
import { CRATES } from './crates';
import { rngFor } from './random';
import { findCrateItem, Rng, shardValue } from './rules';
import { ArcadeData, CrateItem, Drop, Listing, Rarity, Sale } from './types';

/** Share of the sale price the house keeps. */
export const MARKET_FEE = 0.1;
/** Items sell on the market for about this many times what they scrap for. */
export const MARKET_MULTIPLE = 3;
export const BOARD_SIZE = 12;
export const MAX_LISTINGS = 10;
export const MAX_PRICE = 99_999;
/** Asking more than this many times the going rate never finds a buyer. */
export const NO_SALE_ABOVE = 2.5;
const HOUR_MS = 3_600_000;

export interface HouseOffer {
  id: string;
  item: CrateItem;
  crateId: string;
  wear: number;
  foil: boolean;
  price: number;
  /** What the item usually goes for, so the screen can show a deal or a markup. */
  value: number;
  seller: string;
  note: string;
}

/** The going rate for an item in a given condition. */
export function marketValue(item: CrateItem, wear: number, foil: boolean): number {
  return shardValue(item, wear, foil) * MARKET_MULTIPLE;
}

export function dropMarketValue(drop: Drop): number {
  const item = findCrateItem(drop.itemId);
  return item ? marketValue(item, drop.wear, drop.foil) : 0;
}

export function feeFor(price: number): number {
  return Math.floor(price * MARKET_FEE);
}

const SELLERS = [
  'crate_goblin',
  'mint_only',
  'sal_the_scrapper',
  'night_shift_nina',
  'foil_hunter',
  'pixel_pawn',
  'old_man_wear',
  'queue_dodger',
  'budget_bea',
  'float_checker',
  'trade_up_tom',
  'one_more_key',
];

/** The board leans towards the better items; nobody posts a thread for a common. */
const BOARD_ODDS: [Rarity, number][] = [
  ['common', 0.3],
  ['uncommon', 0.3],
  ['rare', 0.22],
  ['epic', 0.12],
  ['legendary', 0.06],
];

function note(ratio: number, wear: number, foil: boolean, rng: Rng): string {
  if (ratio < 0.92) return rng() < 0.5 ? 'quick sale, need shards for keys.' : 'priced to move.';
  if (ratio > 1.35) return rng() < 0.5 ? 'i know what i have.' : 'no lowballs. price is firm.';
  if (foil) return 'foil. check the plate.';
  if (wear < 0.07) return 'mint. look at that number.';
  return rng() < 0.5 ? 'fair price.' : 'selling doubles.';
}

/** Today's offers from house traders. The same day always gives the same board. */
export function houseOffers(day: string): HouseOffer[] {
  const rng = rngFor(`market:${day}`);
  const openCrates = CRATES.filter((c) => !c.plus);
  return Array.from({ length: BOARD_SIZE }, (_, i) => {
    const crate = openCrates[Math.floor(rng() * openCrates.length)];
    const roll = rng();
    let sum = 0;
    let rarity: Rarity = 'common';
    for (const [r, chance] of BOARD_ODDS) {
      rarity = r;
      sum += chance;
      if (roll < sum) break;
    }
    const pool = crate.items.filter((x) => x.rarity === rarity);
    const item = pool[Math.floor(rng() * pool.length)] ?? crate.items[0];
    const wear = rng();
    const foil = rng() < 0.12;
    const value = marketValue(item, wear, foil);
    const ratio = 0.75 + rng() * 0.9;
    return {
      id: `${day}:${i}`,
      item,
      crateId: crate.id,
      wear,
      foil,
      value,
      price: Math.max(1, Math.round(value * ratio)),
      seller: SELLERS[Math.floor(rng() * SELLERS.length)],
      note: note(ratio, wear, foil, rng),
    };
  });
}

function boughtToday(data: ArcadeData, day: string): string[] {
  return data.marketDay === day ? data.marketBought : [];
}

export function openOffers(data: ArcadeData, day: string): HouseOffer[] {
  const gone = new Set(boughtToday(data, day));
  return houseOffers(day).filter((offer) => !gone.has(offer.id));
}

export type MarketRefusal = 'no-shards' | 'gone' | 'full' | 'bad-price' | 'not-found';

export function buyOffer(data: ArcadeData, offerId: string, day: string, now: number, uid: string): ArcadeData | MarketRefusal {
  const offer = openOffers(data, day).find((o) => o.id === offerId);
  if (!offer) return 'gone';
  if (data.shards < offer.price) return 'no-shards';
  const drop: Drop = { uid, itemId: offer.item.id, crateId: offer.crateId, wear: offer.wear, foil: offer.foil, at: now };
  return {
    ...data,
    shards: data.shards - offer.price,
    inventory: [drop, ...data.inventory],
    marketDay: day,
    marketBought: [...boughtToday(data, day), offer.id],
  };
}

/** Moves an item from the inventory onto the market at the asking price. */
export function listDrop(data: ArcadeData, uid: string, price: number, now: number): ArcadeData | MarketRefusal {
  const drop = data.inventory.find((d) => d.uid === uid);
  if (!drop) return 'not-found';
  if (!Number.isInteger(price) || price < 1 || price > MAX_PRICE) return 'bad-price';
  if (data.listings.length >= MAX_LISTINGS) return 'full';
  const listing: Listing = { drop, price, listedAt: now };
  return { ...data, inventory: data.inventory.filter((d) => d.uid !== uid), listings: [listing, ...data.listings] };
}

export function cancelListing(data: ArcadeData, uid: string): ArcadeData {
  const listing = data.listings.find((l) => l.drop.uid === uid);
  if (!listing) return data;
  return { ...data, listings: data.listings.filter((l) => l.drop.uid !== uid), inventory: [listing.drop, ...data.inventory] };
}

/**
 * How long a listing waits for a house buyer. A fair price sells within an hour or
 * two, a bargain within minutes, and the wait grows steeply with the markup.
 */
export function sellDelayMs(listing: Listing): number {
  const value = dropMarketValue(listing.drop);
  if (value <= 0) return Infinity;
  const ratio = listing.price / value;
  if (ratio > NO_SALE_ABOVE) return Infinity;
  const patience = 0.5 + rngFor(`buyer:${listing.drop.uid}:${listing.price}`)();
  return (0.05 + ratio ** 4 * patience) * HOUR_MS;
}

export function sellsAt(listing: Listing): number {
  return listing.listedAt + sellDelayMs(listing);
}

const SALES_KEPT = 20;

/** Completes every listing whose buyer has arrived, paying the price minus the fee. */
export function settleListings(data: ArcadeData, now: number): { data: ArcadeData; sold: Sale[] } {
  const sold: Sale[] = [];
  const open: Listing[] = [];
  for (const listing of data.listings) {
    const at = sellsAt(listing);
    if (at <= now)
      sold.push({ uid: listing.drop.uid, itemId: listing.drop.itemId, foil: listing.drop.foil, price: listing.price, fee: feeFor(listing.price), at });
    else open.push(listing);
  }
  if (sold.length === 0) return { data, sold };
  return {
    sold,
    data: {
      ...data,
      listings: open,
      shards: data.shards + sold.reduce((sum, s) => sum + s.price - s.fee, 0),
      sales: [...sold, ...data.sales].sort((a, b) => b.at - a.at).slice(0, SALES_KEPT),
    },
  };
}

/** Recent going rates for an item in average condition, oldest first, for the price chart. */
export function priceHistory(item: CrateItem, day: string, days = 14): number[] {
  const base = marketValue(item, 0.25, false);
  const rng = rngFor(`history:${item.id}:${day.slice(0, 7)}`);
  let drift = 1;
  return Array.from({ length: days }, () => {
    drift = Math.min(1.3, Math.max(0.75, drift + (rng() - 0.5) * 0.12));
    return Math.max(1, Math.round(base * drift));
  });
}

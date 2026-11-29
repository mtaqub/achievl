import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { crateById } from '@/arcade/crates';
import * as gacha from '@/arcade/gacha';
import * as market from '@/arcade/market';
import * as minigames from '@/arcade/minigames';
import { grantProduct } from '@/arcade/premium';
import * as rules from '@/arcade/rules';
import { ArcadeData, BoxPull, LootKind, Sale } from '@/arcade/types';
import { makeId } from '@/game/engine';

interface ArcadeStore {
  data: ArcadeData;
  /** Opens a crate; returns the spin to animate, or why it was refused. */
  openCrate: (crateId: string, earnedKeys: number) => rules.Spin | rules.Refusal;
  openBox: (earnedBoxes: number) => BoxPull[] | rules.Refusal;
  scrap: (uids: string[]) => void;
  buyKey: () => void;
  buyBox: () => void;
  claimDaily: (today: string) => void;
  setWishes: (wishes: LootKind[]) => void;
  setQuickOpen: (on: boolean) => void;
  /** One or ten banner pulls on the given day's banner. */
  pull: (day: string, count: 1 | 10) => gacha.PullResult[] | 'no-tickets';
  claimSpark: (day: string) => gacha.PullResult | 'no-sparks';
  buyTicket: () => void;
  claimFreeTicket: (today: string) => void;
  /** Records a finished minigame; returns the tickets it paid. */
  recordPlay: (gameId: string, score: number, day: string) => { tickets: number; best: boolean };
  buyOffer: (offerId: string, day: string) => market.MarketRefusal | 'ok';
  listDrop: (uid: string, price: number) => market.MarketRefusal | 'ok';
  cancelListing: (uid: string) => void;
  /** Completes any listings whose buyer has arrived; returns what sold. */
  settleMarket: () => Sale[];
  /** Applies a purchase the store has confirmed. */
  grant: (productId: string) => void;
  /** Development builds only: try the Plus perks without a store. */
  previewPlus: (on: boolean) => void;
  resetAll: () => void;
}

export const ARCADE_KEY = 'achievl/arcade-v1';

export const useArcade = create<ArcadeStore>()(
  persist(
    (set, get) => ({
      data: rules.initialArcade(),

      openCrate: (crateId, earnedKeys) => {
        const crate = crateById(crateId);
        if (!crate) return 'no-keys';
        const result = rules.openCrate(get().data, crate, earnedKeys, Math.random, Date.now(), makeId('drop'));
        if (typeof result === 'string') return result;
        set({ data: result.data });
        return result.spin;
      },
      openBox: (earnedBoxes) => {
        const result = rules.openBox(get().data, earnedBoxes, Math.random, Date.now());
        if (typeof result === 'string') return result;
        set({ data: result.data });
        return result.pulls;
      },
      scrap: (uids) => set((s) => ({ data: rules.scrapDrops(s.data, uids) })),
      buyKey: () => set((s) => ({ data: rules.buyKey(s.data) })),
      buyBox: () => set((s) => ({ data: rules.buyBox(s.data) })),
      claimDaily: (today) => set((s) => ({ data: rules.claimDaily(s.data, today) })),
      setWishes: (wishes) => set((s) => ({ data: rules.setWishes(s.data, wishes) })),
      setQuickOpen: (on) => set((s) => ({ data: { ...s.data, quickOpen: on } })),
      pull: (day, count) => {
        const result = gacha.pull(get().data, gacha.bannerFor(day), count, Math.random);
        if (typeof result === 'string') return result;
        set({ data: result.data });
        return result.results;
      },
      claimSpark: (day) => {
        const result = gacha.claimSpark(get().data, gacha.bannerFor(day));
        if (typeof result === 'string') return result;
        set({ data: result.data });
        return result.result;
      },
      buyTicket: () => set((s) => ({ data: gacha.buyTicket(s.data) })),
      claimFreeTicket: (today) => set((s) => ({ data: gacha.claimFreeTicket(s.data, today) })),
      recordPlay: (gameId, score, day) => {
        const game = minigames.gameById(gameId);
        if (!game) return { tickets: 0, best: false };
        const result = minigames.recordPlay(get().data, game, score, day);
        set({ data: result.data });
        return { tickets: result.tickets, best: result.best };
      },
      buyOffer: (offerId, day) => {
        const result = market.buyOffer(get().data, offerId, day, Date.now(), makeId('drop'));
        if (typeof result === 'string') return result;
        set({ data: result });
        return 'ok';
      },
      listDrop: (uid, price) => {
        const result = market.listDrop(get().data, uid, price, Date.now());
        if (typeof result === 'string') return result;
        set({ data: result });
        return 'ok';
      },
      cancelListing: (uid) => set((s) => ({ data: market.cancelListing(s.data, uid) })),
      settleMarket: () => {
        const result = market.settleListings(get().data, Date.now());
        if (result.sold.length > 0) set({ data: result.data });
        return result.sold;
      },
      grant: (productId) => set((s) => ({ data: grantProduct(s.data, productId) })),
      previewPlus: (on) => set((s) => ({ data: { ...s.data, plus: on, quickOpen: on ? s.data.quickOpen : false } })),
      resetAll: () => set({ data: rules.initialArcade() }),
    }),
    {
      name: ARCADE_KEY,
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ data: state.data }),
      merge: (saved, current) => {
        const stored = (saved as { data?: Partial<ArcadeData> } | undefined)?.data;
        return stored ? { ...current, data: { ...rules.initialArcade(), ...stored } } : current;
      },
    }
  )
);

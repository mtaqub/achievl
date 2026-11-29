import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';

import * as market from '@/arcade/market';
import { findCrateItem, wearGrade } from '@/arcade/rules';
import { CrateItem, Drop, RARITY_COLOR, RARITY_ORDER } from '@/arcade/types';
import { Tile } from '@/arcade/ui/Tile';
import { Btn } from '@/components/Btn';
import { Divider, Field, Segmented } from '@/components/controls';
import { Panel } from '@/components/Panel';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { formatTime } from '@/game/dates';
import { useClock } from '@/hooks/useClock';
import { useArcade } from '@/store/useArcade';
import { useTheme } from '@/theme/ThemeProvider';

type Tab = 'board' | 'sell' | 'mine';

const itemName = (item: CrateItem, foil: boolean) => `${foil ? '★ ' : ''}${item.weapon} | ${item.finish}`;
const condition = (wear: number) => `${wearGrade(wear)} · ${wear.toFixed(4)}`;

/** Two weeks of going rates as a small line. */
function Sparkline({ values, color }: { values: number[]; color: string }) {
  const w = 72;
  const h = 22;
  const lo = Math.min(...values);
  const span = Math.max(1, Math.max(...values) - lo);
  const points = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - 2 - ((v - lo) / span) * (h - 4)}`).join(' ');
  return (
    <Svg width={w} height={h} accessibilityLabel={`Going rate over two weeks, from ${values[0]} to ${values[values.length - 1]} shards`}>
      <Polyline points={points} fill="none" stroke={color} strokeWidth={1.5} />
    </Svg>
  );
}

function waitWords(ms: number): string {
  if (!Number.isFinite(ms)) return 'too dear to find a buyer';
  const hours = ms / 3_600_000;
  if (hours < 0.4) return 'should sell within minutes';
  if (hours < 2) return 'should sell within an hour or two';
  if (hours < 10) return 'may take most of a day';
  return 'may take a day or more';
}

export default function Market() {
  const { colors } = useTheme();
  const { today, hour } = useClock();
  const data = useArcade((s) => s.data);
  const buyOffer = useArcade((s) => s.buyOffer);
  const listDrop = useArcade((s) => s.listDrop);
  const cancelListing = useArcade((s) => s.cancelListing);
  const settleMarket = useArcade((s) => s.settleMarket);
  const [tab, setTab] = useState<Tab>('board');
  // Sales that were already on record when the screen opened; anything newer is announced.
  const [seen] = useState(() => new Set(useArcade.getState().data.sales.map((s) => s.uid)));
  const [picked, setPicked] = useState<Drop | null>(null);
  const [price, setPrice] = useState('');

  // Complete any sales whose buyer has arrived: on opening, and as the clock moves on.
  useEffect(() => {
    settleMarket();
  }, [settleMarket, hour]);
  const justSold = data.sales.filter((s) => !seen.has(s.uid));

  const offers = useMemo(() => market.openOffers(data, today), [data, today]);
  const stock = data.inventory
    .map((drop) => ({ drop, item: findCrateItem(drop.itemId) }))
    .filter((row): row is { drop: Drop; item: CrateItem } => !!row.item)
    .sort((a, b) => RARITY_ORDER.indexOf(b.item.rarity) - RARITY_ORDER.indexOf(a.item.rarity) || b.drop.at - a.drop.at);

  const pickedItem = picked ? findCrateItem(picked.itemId) : undefined;
  const asking = Number(price);
  const validPrice = Number.isInteger(asking) && asking >= 1 && asking <= market.MAX_PRICE;
  const pick = (drop: Drop) => {
    setPicked(drop);
    setPrice(String(market.dropMarketValue(drop)));
  };
  const list = () => {
    if (!picked || !validPrice) return;
    if (listDrop(picked.uid, asking) === 'ok') {
      setPicked(null);
      setTab('mine');
    }
  };

  return (
    <Screen title="Trading post" subtitle={`${data.shards} shards · ${data.listings.length}/${market.MAX_LISTINGS} listings`} back>
      {justSold.length > 0 && (
        <Panel title="Sold" icon="cash-check">
          <Txt>
            {`${justSold.length} ${justSold.length === 1 ? 'listing' : 'listings'} sold for ${justSold.reduce((sum, s) => sum + s.price - s.fee, 0)} shards after fees.`}
          </Txt>
        </Panel>
      )}

      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'board', label: 'Board', icon: 'forum' },
          { value: 'sell', label: 'Sell', icon: 'tag' },
          { value: 'mine', label: `Mine (${data.listings.length})`, icon: 'storefront' },
        ]}
      />

      {tab === 'board' && (
        <>
          <Txt variant="caption" color="dim">
            Posts here are from house traders — simulated sellers on this device, with a new board every day. Trading with other players needs an online
            service, which is not connected yet.
          </Txt>
          <Panel title="For sale today" icon="forum">
            {offers.length === 0 && <Txt color="dim">You bought the lot. New posts go up tomorrow.</Txt>}
            {offers.map((offer, i) => {
              const delta = Math.round((offer.price / offer.value - 1) * 100);
              return (
                <View key={offer.id}>
                  {i > 0 && <Divider />}
                  <View style={styles.post}>
                    <Tile item={offer.item} uid={`offer-${offer.id}`} foil={offer.foil} width={78} />
                    <View style={styles.text}>
                      <Txt variant="bodyStrong" numberOfLines={2} color={offer.foil ? '#E08A1E' : 'text'}>
                        {itemName(offer.item, offer.foil)}
                      </Txt>
                      <Txt variant="caption" color={RARITY_COLOR[offer.item.rarity]}>{`${offer.item.rarity} · ${condition(offer.wear)}`}</Txt>
                      <Txt variant="caption" color="dim" numberOfLines={2}>{`${offer.seller}: “${offer.note}”`}</Txt>
                      <View style={styles.rate}>
                        <Sparkline values={market.priceHistory(offer.item, today)} color={colors.accent} />
                        <Txt variant="caption" color={delta <= 0 ? colors.xp : colors.textDim}>
                          {delta === 0 ? 'at the going rate' : `${Math.abs(delta)}% ${delta < 0 ? 'under' : 'over'} the going rate`}
                        </Txt>
                      </View>
                    </View>
                    <Btn
                      label={String(offer.price)}
                      icon="diamond-stone"
                      size="sm"
                      disabled={data.shards < offer.price}
                      onPress={() => buyOffer(offer.id, today)}
                      accessibilityLabel={`Buy ${itemName(offer.item, offer.foil)} for ${offer.price} shards`}
                    />
                  </View>
                </View>
              );
            })}
          </Panel>
        </>
      )}

      {tab === 'sell' && (
        <>
          {picked && pickedItem && (
            <Panel title="Set a price" icon="tag">
              <View style={styles.block}>
                <Txt variant="bodyStrong">{itemName(pickedItem, picked.foil)}</Txt>
                <Txt variant="caption" color="dim">{`${condition(picked.wear)} · going rate ${market.dropMarketValue(picked)} shards`}</Txt>
                <Field label="Asking price" suffix="shards" value={price} onChangeText={setPrice} keyboardType="number-pad" maxLength={5} />
                <Txt variant="caption" color={validPrice ? 'dim' : colors.danger}>
                  {validPrice
                    ? `You get ${asking - market.feeFor(asking)} after the ${Math.round(market.MARKET_FEE * 100)}% fee. At this price it ${waitWords(market.sellDelayMs({ drop: picked, price: asking, listedAt: 0 }))}.`
                    : `Enter a whole number from 1 to ${market.MAX_PRICE}.`}
                </Txt>
                <View style={styles.buttons}>
                  <Btn label="Cancel" variant="secondary" onPress={() => setPicked(null)} style={styles.button} />
                  <Btn
                    label="List it"
                    icon="tag"
                    disabled={!validPrice || data.listings.length >= market.MAX_LISTINGS}
                    onPress={list}
                    style={styles.button}
                    accessibilityLabel="List this item for sale"
                  />
                </View>
              </View>
            </Panel>
          )}
          <Panel title="Your items" icon="treasure-chest">
            {stock.length === 0 && <Txt color="dim">Nothing to sell. Items you unbox from crates can be listed here.</Txt>}
            {stock.map(({ drop, item }, i) => (
              <View key={drop.uid}>
                {i > 0 && <Divider />}
                <View style={styles.post}>
                  <Tile item={item} uid={`sell-${drop.uid}`} foil={drop.foil} width={70} />
                  <View style={styles.text}>
                    <Txt variant="bodyStrong" numberOfLines={2} color={drop.foil ? '#E08A1E' : 'text'}>
                      {itemName(item, drop.foil)}
                    </Txt>
                    <Txt variant="caption" color={RARITY_COLOR[item.rarity]}>{`${item.rarity} · ${condition(drop.wear)}`}</Txt>
                    <Txt variant="caption" color="dim">{`going rate ${market.dropMarketValue(drop)} shards`}</Txt>
                  </View>
                  <Btn
                    label="Sell"
                    icon="tag"
                    size="sm"
                    variant="secondary"
                    onPress={() => pick(drop)}
                    accessibilityLabel={`Sell ${itemName(item, drop.foil)}`}
                  />
                </View>
              </View>
            ))}
          </Panel>
        </>
      )}

      {tab === 'mine' && (
        <>
          <Panel title="Listed" icon="storefront">
            {data.listings.length === 0 && <Txt color="dim">You have nothing listed. Pick an item under Sell.</Txt>}
            {data.listings.map((listing, i) => {
              const item = findCrateItem(listing.drop.itemId);
              if (!item) return null;
              return (
                <View key={listing.drop.uid}>
                  {i > 0 && <Divider />}
                  <View style={styles.post}>
                    <Tile item={item} uid={`mine-${listing.drop.uid}`} foil={listing.drop.foil} width={70} />
                    <View style={styles.text}>
                      <Txt variant="bodyStrong" numberOfLines={2}>
                        {itemName(item, listing.drop.foil)}
                      </Txt>
                      <Txt variant="caption" color="dim">{`${listing.price} shards · going rate ${market.dropMarketValue(listing.drop)}`}</Txt>
                      <Txt variant="caption" color="dim">{`listed ${formatTime(listing.listedAt)} · ${waitWords(market.sellDelayMs(listing))}`}</Txt>
                    </View>
                    <Btn
                      label="Take down"
                      size="sm"
                      variant="secondary"
                      onPress={() => cancelListing(listing.drop.uid)}
                      accessibilityLabel={`Take down ${itemName(item, listing.drop.foil)}`}
                    />
                  </View>
                </View>
              );
            })}
          </Panel>
          <Panel title="Recent sales" icon="history">
            {data.sales.length === 0 && <Txt color="dim">No sales yet.</Txt>}
            {data.sales.map((sale, i) => {
              const item = findCrateItem(sale.itemId);
              return (
                <View key={sale.uid}>
                  {i > 0 && <Divider />}
                  <View style={styles.sale}>
                    <Txt style={styles.text} numberOfLines={1}>
                      {item ? itemName(item, sale.foil) : 'item'}
                    </Txt>
                    <Txt variant="bodyStrong" color={colors.xp}>{`+${sale.price - sale.fee}`}</Txt>
                  </View>
                </View>
              );
            })}
          </Panel>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: 10 },
  post: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  text: { flex: 1, gap: 2 },
  rate: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  buttons: { flexDirection: 'row', gap: 8 },
  button: { flex: 1 },
  sale: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
});

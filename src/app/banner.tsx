import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import * as gacha from '@/arcade/gacha';
import { feedbackLevel } from '@/arcade/ui/feedbackLevel';
import { reveal } from '@/arcade/ui/feedback';
import { RelicCard } from '@/arcade/ui/RelicCard';
import { Btn } from '@/components/Btn';
import { Divider, Row } from '@/components/controls';
import { Icon } from '@/components/Icon';
import { Bar } from '@/components/Meter';
import { Panel } from '@/components/Panel';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { useClock } from '@/hooks/useClock';
import { useArcade } from '@/store/useArcade';
import { useTheme } from '@/theme/ThemeProvider';

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

function Balance({ icon, value, label, color }: { icon: string; value: string; label: string; color: string }) {
  return (
    <View style={styles.balance} accessible accessibilityLabel={`${value} ${label}`}>
      <Icon name={icon} size={20} color={color} />
      <Txt variant="number" size={18}>
        {value}
      </Txt>
      <Txt variant="label" size={9.5} color="dim">
        {label}
      </Txt>
    </View>
  );
}

export default function Banner() {
  const { colors } = useTheme();
  const router = useRouter();
  const { today } = useClock();
  const data = useArcade((s) => s.data);
  const pull = useArcade((s) => s.pull);
  const claimSpark = useArcade((s) => s.claimSpark);
  const buyTicket = useArcade((s) => s.buyTicket);
  const claimFreeTicket = useArcade((s) => s.claimFreeTicket);
  const [results, setResults] = useState<gacha.PullResult[]>([]);

  const banner = gacha.bannerFor(today);
  const untilCertain = gacha.HARD_PITY - data.pity5;

  const show = (list: gacha.PullResult[]) => {
    setResults(list);
    reveal(feedbackLevel(Math.max(...list.map((r) => r.relic.stars))));
  };
  const doPull = (count: 1 | 10) => {
    const out = pull(today, count);
    if (typeof out !== 'string') show(out);
  };
  const doSpark = () => {
    const out = claimSpark(today);
    if (typeof out !== 'string') show([out]);
  };

  return (
    <Screen title="Banner" subtitle={`${banner.daysLeft} ${banner.daysLeft === 1 ? 'day' : 'days'} left on this one`} back>
      <Panel title="Featured this week" icon="star-shooting">
        <View style={styles.featured}>
          <RelicCard relic={banner.featured} width={132} note={data.relics[banner.featured.id] ? `rank ${data.relics[banner.featured.id]}` : 'rate up'} />
          <View style={styles.featuredText}>
            <Txt variant="title" size={18}>
              {banner.featured.name}
            </Txt>
            <Txt variant="caption" color="dim">
              {banner.featured.blurb}
            </Txt>
            <View style={styles.four}>
              {banner.featured4.map((relic) => (
                <RelicCard key={relic.id} relic={relic} width={62} />
              ))}
            </View>
          </View>
        </View>
      </Panel>

      <Panel>
        <View style={styles.block}>
          <View style={styles.balances}>
            <Balance icon="ticket-confirmation" value={String(data.tickets)} label="tickets" color={colors.gold} />
            <Balance icon="creation" value={`${data.sparks}/${gacha.SPARK_COST}`} label="sparks" color={colors.accentAlt} />
            <Balance icon="diamond-stone" value={String(data.shards)} label="shards" color={colors.platinum} />
          </View>
          <View style={styles.pity}>
            <Txt variant="caption" color="dim">
              {`A five-star is certain within ${untilCertain} ${untilCertain === 1 ? 'pull' : 'pulls'}.${data.promised ? ' The next one is promised to be the featured relic.' : ''}`}
            </Txt>
            <Bar value={data.pity5 / gacha.HARD_PITY} color={colors.gold} height={8} />
          </View>
          <View style={styles.buttons}>
            <Btn
              label="Pull ×1"
              icon="ticket-confirmation"
              disabled={data.tickets < 1}
              onPress={() => doPull(1)}
              style={styles.button}
              accessibilityLabel="Pull once for 1 ticket"
            />
            <Btn
              label="Pull ×10"
              icon="ticket-confirmation"
              disabled={data.tickets < 10}
              onPress={() => doPull(10)}
              style={styles.button}
              accessibilityLabel="Pull ten times for 10 tickets"
            />
          </View>
          <View style={styles.buttons}>
            <Btn
              label={gacha.canClaimFreeTicket(data, today) ? 'Free ticket' : 'Free ticket claimed'}
              icon="gift"
              size="sm"
              variant="secondary"
              disabled={!gacha.canClaimFreeTicket(data, today)}
              onPress={() => claimFreeTicket(today)}
              style={styles.button}
            />
            <Btn
              label={`Ticket · ${gacha.TICKET_PRICE} shards`}
              icon="diamond-stone"
              size="sm"
              variant="secondary"
              disabled={data.shards < gacha.TICKET_PRICE}
              onPress={buyTicket}
              style={styles.button}
              accessibilityLabel={`Buy a ticket for ${gacha.TICKET_PRICE} shards`}
            />
          </View>
          {data.sparks >= gacha.SPARK_COST && <Btn label={`Claim ${banner.featured.name} · ${gacha.SPARK_COST} sparks`} icon="creation" onPress={doSpark} />}
        </View>
      </Panel>

      {results.length > 0 && (
        <Panel title={results.length === 1 ? 'You pulled' : `You pulled ${results.length}`} icon="package-variant">
          <View style={styles.results}>
            {results.map((result, i) => (
              <RelicCard
                key={i}
                relic={result.relic}
                width={results.length === 1 ? 140 : 94}
                note={result.shards > 0 ? `max rank · +${result.shards} shards` : result.isNew ? 'new' : `rank ${result.rank}`}
              />
            ))}
          </View>
        </Panel>
      )}

      <Panel title="More" icon="dots-horizontal">
        <Row
          icon="controller-classic"
          title="Earn tickets"
          subtitle="Minigames pay tickets every day."
          onPress={() => router.push('/minigames')}
          right={<Icon name="chevron-right" size={24} color={colors.textDim} />}
        />
        <Divider />
        <Row
          icon="cards"
          title="Relics"
          subtitle={`${Object.keys(data.relics).length} found · ${data.pulls} pulls made`}
          onPress={() => router.push('/relics')}
          right={<Icon name="chevron-right" size={24} color={colors.textDim} />}
        />
      </Panel>

      <Panel title="Odds" icon="percent">
        <View style={styles.odds}>
          <Txt variant="caption" color="dim">
            {`Five-star: ${pct(gacha.BASE_5)} a pull. From pull ${gacha.SOFT_PITY_FROM} since your last one it rises by ${pct(gacha.SOFT_PITY_STEP)} each pull, and pull ${gacha.HARD_PITY} is certain.`}
          </Txt>
          <Txt variant="caption" color="dim">
            {`A five-star is the featured relic ${pct(gacha.FEATURED_5)} of the time. If it is not, your next five-star will be.`}
          </Txt>
          <Txt variant="caption" color="dim">
            {`Four-star: ${pct(gacha.BASE_4)} a pull, and certain within every ${gacha.PITY_4} pulls. Half of them are one of the two featured four-stars.`}
          </Txt>
          <Txt variant="caption" color="dim">
            {`Everything else is a three-star. Each pull also gives one spark; ${gacha.SPARK_COST} sparks buy the featured relic outright.`}
          </Txt>
          <Txt variant="caption" color="dim">
            Tickets come from minigames, the daily free ticket and shards. They cannot be bought with money.
          </Txt>
        </View>
      </Panel>
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: 12 },
  featured: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  featuredText: { flex: 1, gap: 6 },
  four: { flexDirection: 'row', gap: 6, marginTop: 2 },
  balances: { flexDirection: 'row' },
  balance: { flex: 1, alignItems: 'center', gap: 2 },
  pity: { gap: 6 },
  buttons: { flexDirection: 'row', gap: 8 },
  button: { flex: 1 },
  results: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  odds: { gap: 8 },
});

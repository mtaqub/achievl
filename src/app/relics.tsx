import React from 'react';
import { StyleSheet, View } from 'react-native';

import { MAX_RANK, RELICS, Stars } from '@/arcade/relics';
import { RelicCard } from '@/arcade/ui/RelicCard';
import { Panel } from '@/components/Panel';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { useArcade } from '@/store/useArcade';

const TIERS: { stars: Stars; title: string }[] = [
  { stars: 5, title: 'Five-star' },
  { stars: 4, title: 'Four-star' },
  { stars: 3, title: 'Three-star' },
];

export default function Relics() {
  const owned = useArcade((s) => s.data.relics);
  const count = RELICS.filter((r) => owned[r.id]).length;

  return (
    <Screen title="Relics" subtitle={`${count} of ${RELICS.length} found`} back>
      <Txt variant="caption" color="dim">
        {`Pulling a relic you already have raises its rank, up to rank ${MAX_RANK}. After that, copies pay shards.`}
      </Txt>
      {TIERS.map(({ stars, title }) => {
        const list = RELICS.filter((r) => r.stars === stars);
        return (
          <Panel key={stars} title={`${title} · ${list.filter((r) => owned[r.id]).length}/${list.length}`} icon="star-four-points">
            <View style={styles.grid}>
              {list.map((relic) => {
                const rank = owned[relic.id] ?? 0;
                return <RelicCard key={relic.id} relic={relic} width={98} dim={rank === 0} note={rank > 0 ? `rank ${rank}` : 'not found'} />;
              })}
            </View>
          </Panel>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
});

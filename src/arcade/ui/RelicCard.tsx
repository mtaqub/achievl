import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Txt } from '@/components/Txt';

import { Relic, Stars } from '../relics';

export const STAR_COLOR: Record<Stars, string> = { 3: '#4B8DF8', 4: '#9B5CF6', 5: '#F2B01E' };

/** A relic as a card: its icon on its two colours, with its stars. Dark in every era, like the crate tiles. */
export function RelicCard({ relic, width = 96, note, dim }: { relic: Relic; width?: number; note?: string; dim?: boolean }) {
  const colour = STAR_COLOR[relic.stars];
  return (
    <View
      style={[styles.card, { width, borderColor: colour, opacity: dim ? 0.35 : 1 }]}
      accessible
      accessibilityLabel={`${relic.name}, ${relic.stars} stars${note ? `, ${note}` : ''}`}>
      <LinearGradient colors={[relic.paint[0], relic.paint[1]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.art, { height: width * 0.78 }]}>
        <Icon name={relic.icon} size={width * 0.42} color="rgba(255,255,255,0.95)" />
      </LinearGradient>
      <View style={styles.foot}>
        <Txt variant="caption" size={10} color={colour} numberOfLines={1}>
          {'★'.repeat(relic.stars)}
        </Txt>
        <Txt variant="caption" size={10} color="#FFFFFF" numberOfLines={1}>
          {relic.name}
        </Txt>
        {note ? (
          <Txt variant="caption" size={9.5} color="#C3CAD3" numberOfLines={1}>
            {note}
          </Txt>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 2, borderRadius: 6, overflow: 'hidden', backgroundColor: '#23262C' },
  art: { alignItems: 'center', justifyContent: 'center' },
  foot: { paddingHorizontal: 6, paddingVertical: 5, gap: 1 },
});

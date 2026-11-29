import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { useTheme } from '@/theme/ThemeProvider';

import { dealPairs, pairsScore } from '../minigames';
import { reveal, tick } from '../ui/feedback';

const FLIP_BACK_MS = 750;

/** Pair up: twelve face-down cards, six pairs. Fewer turns scores higher. */
export function Pairs({ onFinish }: { onFinish: (score: number) => void }) {
  const { colors, shape } = useTheme();
  const [deck] = useState(() => dealPairs(Math.random));
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [turns, setTurns] = useState(0);

  // A mismatched pair stays face up for a moment, then turns back.
  useEffect(() => {
    if (open.length < 2) return;
    const timer = setTimeout(() => setOpen([]), FLIP_BACK_MS);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (matched.length === deck.length) onFinish(pairsScore(turns));
  }, [matched, deck, turns, onFinish]);

  const flip = (index: number) => {
    if (open.length >= 2 || open.includes(index) || matched.includes(index)) return;
    tick();
    if (open.length === 0) return setOpen([index]);
    setTurns((n) => n + 1);
    const first = open[0];
    if (deck[first] === deck[index]) {
      reveal(1);
      setMatched((m) => [...m, first, index]);
      setOpen([]);
    } else {
      setOpen([first, index]);
    }
  };

  return (
    <View style={styles.game}>
      <Txt variant="heading" center>{`${matched.length / 2} of ${deck.length / 2} pairs · ${turns} ${turns === 1 ? 'turn' : 'turns'}`}</Txt>
      <View style={styles.grid}>
        {deck.map((icon, index) => {
          const done = matched.includes(index);
          const up = done || open.includes(index);
          return (
            <Pressable
              key={index}
              accessibilityRole="button"
              accessibilityLabel={up ? `Card ${index + 1}: ${icon.replace(/-/g, ' ')}` : `Card ${index + 1}, face down`}
              onPress={() => flip(index)}
              style={[
                styles.card,
                {
                  borderRadius: shape.radius,
                  borderColor: done ? colors.xp : up ? colors.accent : colors.insetBorder,
                  backgroundColor: up ? colors.inset : colors.accent,
                  opacity: done ? 0.55 : 1,
                },
              ]}>
              <Icon name={up ? icon : 'help'} size={30} color={up ? colors.text : colors.accentText} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  game: { gap: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  card: { width: '22%', aspectRatio: 0.8, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
});

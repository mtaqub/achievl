import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Txt } from '@/components/Txt';
import { useTheme } from '@/theme/ThemeProvider';

import { ECHO_PADS, extendEcho } from '../minigames';
import { reveal, thud, tick } from '../ui/feedback';

const LIT_MS = 420;
const GAP_MS = 170;
const MAX_ROUNDS = 12;

/** Echo grid: the pads light up in a growing order; repeat it. One mistake ends the run. */
export function Echo({ onFinish }: { onFinish: (score: number) => void }) {
  const { colors, shape } = useTheme();
  const [sequence, setSequence] = useState(() => extendEcho([], Math.random));
  const [showing, setShowing] = useState(true);
  const [lit, setLit] = useState<number | null>(null);
  const [entered, setEntered] = useState(0);
  const [wrong, setWrong] = useState<number | null>(null);

  // Play the sequence back, one pad at a time.
  useEffect(() => {
    if (!showing) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    sequence.forEach((pad, i) => {
      const at = 500 + i * (LIT_MS + GAP_MS);
      timers.push(
        setTimeout(() => {
          setLit(pad);
          tick();
        }, at)
      );
      timers.push(setTimeout(() => setLit(null), at + LIT_MS));
    });
    timers.push(setTimeout(() => setShowing(false), 500 + sequence.length * (LIT_MS + GAP_MS)));
    return () => timers.forEach(clearTimeout);
  }, [sequence, showing]);

  const press = (pad: number) => {
    if (showing || wrong !== null) return;
    if (pad !== sequence[entered]) {
      thud();
      setWrong(pad);
      setTimeout(() => onFinish(sequence.length - 1), 700);
      return;
    }
    tick();
    if (entered + 1 < sequence.length) return setEntered(entered + 1);
    reveal(1);
    if (sequence.length >= MAX_ROUNDS) return onFinish(sequence.length);
    setEntered(0);
    setSequence(extendEcho(sequence, Math.random));
    setShowing(true);
  };

  return (
    <View style={styles.game}>
      <Txt
        variant="heading"
        center>{`round ${sequence.length} · ${showing ? 'watch' : wrong !== null ? 'wrong pad' : `your turn (${entered}/${sequence.length})`}`}</Txt>
      <View style={styles.grid}>
        {Array.from({ length: ECHO_PADS }, (_, pad) => {
          const on = lit === pad;
          return (
            <Pressable
              key={pad}
              accessibilityRole="button"
              accessibilityLabel={`Pad ${pad + 1}${on ? ', lit' : ''}`}
              onPress={() => press(pad)}
              style={({ pressed }) => [
                styles.pad,
                {
                  borderRadius: shape.radius,
                  borderColor: wrong === pad ? colors.danger : on ? colors.accent : colors.insetBorder,
                  backgroundColor: wrong === pad ? colors.danger : on || (pressed && !showing) ? colors.accent : colors.inset,
                },
              ]}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  game: { gap: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  pad: { width: '30%', aspectRatio: 1, borderWidth: 2 },
});

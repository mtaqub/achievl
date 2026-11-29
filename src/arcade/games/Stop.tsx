import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { Txt } from '@/components/Txt';
import { useAnimatedValue } from '@/hooks/useAnimatedValue';
import { useTheme } from '@/theme/ThemeProvider';

import { isHit, markerAt, STOP_ROUNDS, stopZone } from '../minigames';
import { reveal, thud } from '../ui/feedback';

const MARKER = 6;
const PAUSE_MS = 650;

/** Skill stop: a marker sweeps a bar; tap to stop it inside the zone. Five rounds. */
export function Stop({ onFinish }: { onFinish: (score: number) => void }) {
  const { colors, shape } = useTheme();
  const position = useAnimatedValue(0);
  const [width, setWidth] = useState(0);
  const [round, setRound] = useState(0);
  const [hits, setHits] = useState(0);
  const [zone, setZone] = useState(() => stopZone(0, Math.random));
  const [stopped, setStopped] = useState<'hit' | 'miss' | null>(null);
  const startedAt = useRef(0);

  // The marker is placed from the clock every frame, so the tap is judged against
  // exactly what is on screen.
  useEffect(() => {
    if (stopped) return;
    startedAt.current = Date.now();
    let frame = requestAnimationFrame(function step() {
      position.setValue(markerAt(Date.now() - startedAt.current, round));
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [position, round, stopped]);

  useEffect(() => {
    if (!stopped) return;
    const timer = setTimeout(() => {
      if (round + 1 >= STOP_ROUNDS) return onFinish(hits);
      setZone(stopZone(round + 1, Math.random));
      setRound(round + 1);
      setStopped(null);
    }, PAUSE_MS);
    return () => clearTimeout(timer);
  }, [stopped, round, hits, onFinish]);

  const stop = () => {
    if (stopped) return;
    const at = markerAt(Date.now() - startedAt.current, round);
    position.setValue(at);
    const hit = isHit(at, zone);
    if (hit) {
      setHits((n) => n + 1);
      reveal(1);
    } else {
      thud();
    }
    setStopped(hit ? 'hit' : 'miss');
  };

  const travel = Math.max(0, width - MARKER);
  return (
    <View style={styles.game}>
      <Txt variant="heading" center>{`round ${round + 1} of ${STOP_ROUNDS} · ${hits} ${hits === 1 ? 'hit' : 'hits'}`}</Txt>
      <View
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={[styles.bar, { backgroundColor: colors.inset, borderColor: colors.insetBorder, borderRadius: Math.min(shape.radius, 8) }]}>
        <View style={[styles.zone, { left: `${zone.start * 100}%`, width: `${zone.width * 100}%`, backgroundColor: colors.xp }]} />
        <Animated.View
          style={[
            styles.marker,
            { backgroundColor: colors.text, transform: [{ translateX: position.interpolate({ inputRange: [0, 1], outputRange: [0, travel] }) }] },
          ]}
        />
      </View>
      <Txt variant="heading" center color={stopped === 'hit' ? colors.xp : stopped === 'miss' ? colors.danger : 'dim'}>
        {stopped === 'hit' ? 'hit!' : stopped === 'miss' ? 'miss' : 'tap stop when the marker is in the zone'}
      </Txt>
      {/* A raw touch responder rather than Pressable: it fires the moment a finger lands,
          with no press delay, so the stop is judged against what was on screen. */}
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel="Stop the marker"
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={stop}
        onStartShouldSetResponder={() => true}
        onResponderGrant={stop}
        style={[styles.button, { backgroundColor: colors.accent, borderRadius: shape.radius, opacity: stopped ? 0.6 : 1 }]}>
        <Txt variant="title" color={colors.accentText}>
          stop
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  game: { gap: 16 },
  bar: { height: 56, borderWidth: 1, overflow: 'hidden', justifyContent: 'center' },
  zone: { position: 'absolute', top: 0, bottom: 0, opacity: 0.75 },
  marker: { position: 'absolute', left: 0, top: 0, bottom: 0, width: MARKER },
  button: { minHeight: 84, alignItems: 'center', justifyContent: 'center' },
});

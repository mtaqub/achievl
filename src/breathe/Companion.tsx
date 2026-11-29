import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

import { useAnimatedValue } from '@/hooks/useAnimatedValue';
import { useTheme } from '@/theme/ThemeProvider';

/** Corners the four shell plates sit at, in degrees clockwise from 12 o'clock. */
const PLATES = [45, 135, 225, 315];
const PLATE_SPAN = 64;
const INNER = 41;
const OUTER = 63;
/** How far a plate drifts out from the core when the breath is full, in canvas units. */
const DRIFT = 24;

/** An arc-shaped plate on a 200-unit canvas centred at 100,100, pointing straight up. */
function platePath(): string {
  const a0 = ((-90 - PLATE_SPAN / 2) * Math.PI) / 180;
  const a1 = ((-90 + PLATE_SPAN / 2) * Math.PI) / 180;
  const p = (r: number, a: number) => `${100 + r * Math.cos(a)} ${100 + r * Math.sin(a)}`;
  return `M ${p(OUTER, a0)} A ${OUTER} ${OUTER} 0 0 1 ${p(OUTER, a1)} L ${p(INNER, a1)} A ${INNER} ${INNER} 0 0 0 ${p(INNER, a0)} Z`;
}
const PLATE = platePath();

/** True when the device asks apps to cut down on motion. */
function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => alive && setReduce(on))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduce;
}

/**
 * Wisp, the breathing companion: a small floating drone with a glowing eye inside four
 * shell plates. `open` (0–1) is how full the breath is: the plates drift apart and the
 * eye brightens as you breathe in, hold open, and fold back in as you breathe out.
 */
export function Companion({ open, size = 220 }: { open: Animated.Value; size?: number }) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const idle = useAnimatedValue(0);

  // A slow, steady clock for the float and the turn of the shell; independent of the breath.
  useEffect(() => {
    if (reduceMotion) {
      idle.setValue(0);
      return;
    }
    const start = Date.now();
    let frame = requestAnimationFrame(function step() {
      idle.setValue((Date.now() - start) / 1000);
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [idle, reduceMotion]);

  const unit = size / 200;
  const bob = Animated.multiply(Animated.modulo(idle, 6.2832).interpolate({ inputRange: [0, 1.5708, 4.7124, 6.2832], outputRange: [0, -1, 1, 0] }), 6 * unit);
  const spin = Animated.modulo(idle, 60).interpolate({ inputRange: [0, 60], outputRange: ['0deg', '360deg'] });
  const tilt = Animated.modulo(idle, 9).interpolate({ inputRange: [0, 2.25, 6.75, 9], outputRange: ['0deg', '-4deg', '4deg', '0deg'] });

  return (
    <View style={[styles.frame, { width: size, height: size }]} accessible accessibilityRole="image" accessibilityLabel="Wisp, your breathing companion">
      {/* Glow behind it: grows and brightens with the breath. */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.layer,
          {
            opacity: open.interpolate({ inputRange: [0, 1], outputRange: [0.25, 0.75] }),
            transform: [{ scale: open.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1.12] }) }],
          },
        ]}>
        <Svg width={size} height={size} viewBox="0 0 200 200">
          <Defs>
            <RadialGradient id="wisp-aura" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={colors.accent} stopOpacity={0.55} />
              <Stop offset="0.55" stopColor={colors.accent} stopOpacity={0.18} />
              <Stop offset="1" stopColor={colors.accent} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={100} cy={100} r={100} fill="url(#wisp-aura)" />
        </Svg>
      </Animated.View>

      <Animated.View style={[styles.layer, { transform: [{ translateY: bob }, { rotate: tilt }] }]}>
        {/* Shell plates, turning slowly as a set. */}
        <Animated.View style={[styles.layer, { transform: [{ rotate: spin }] }]}>
          {PLATES.map((angle) => {
            const rad = (angle * Math.PI) / 180;
            const out = open.interpolate({ inputRange: [0, 1], outputRange: [0, DRIFT * unit] });
            return (
              <Animated.View
                key={angle}
                style={[
                  styles.layer,
                  {
                    transform: [
                      { translateX: Animated.multiply(out, Math.sin(rad)) },
                      { translateY: Animated.multiply(out, -Math.cos(rad)) },
                      { rotate: `${angle}deg` },
                    ],
                  },
                ]}>
                <Svg width={size} height={size} viewBox="0 0 200 200">
                  <Defs>
                    <LinearGradient id={`wisp-plate-${angle}`} x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0" stopColor="#F4F6F8" />
                      <Stop offset="0.6" stopColor="#B7C0C9" />
                      <Stop offset="1" stopColor="#7F8A95" />
                    </LinearGradient>
                  </Defs>
                  <Path d={PLATE} fill={`url(#wisp-plate-${angle})`} stroke="#2C333A" strokeWidth={1.6} strokeLinejoin="round" />
                  {/* A thin lit seam along each plate's inner edge. */}
                  <Path
                    d={`M ${100 - 14} ${100 - INNER - 3} Q 100 ${100 - INNER - 6} ${100 + 14} ${100 - INNER - 3}`}
                    stroke={colors.accent}
                    strokeWidth={2}
                    fill="none"
                    strokeLinecap="round"
                  />
                </Svg>
              </Animated.View>
            );
          })}
        </Animated.View>

        {/* The core and its eye. */}
        <View style={styles.layer} pointerEvents="none">
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Defs>
              <RadialGradient id="wisp-core" cx="42%" cy="38%" r="65%">
                <Stop offset="0" stopColor="#4A535D" />
                <Stop offset="1" stopColor="#161A1F" />
              </RadialGradient>
            </Defs>
            <Circle cx={100} cy={100} r={35} fill="url(#wisp-core)" stroke="#0E1114" strokeWidth={2} />
            <Circle cx={100} cy={100} r={22} fill="none" stroke="#2F363E" strokeWidth={3} />
          </Svg>
        </View>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.layer,
            {
              opacity: open.interpolate({ inputRange: [0, 1], outputRange: [0.65, 1] }),
              transform: [{ scale: open.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1.08] }) }],
            },
          ]}>
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Defs>
              <RadialGradient id="wisp-eye" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor="#FFFFFF" />
                <Stop offset="0.35" stopColor={colors.accent} />
                <Stop offset="1" stopColor={colors.accent} stopOpacity={0.15} />
              </RadialGradient>
            </Defs>
            <Circle cx={100} cy={100} r={17} fill="url(#wisp-eye)" />
            <Circle cx={100} cy={100} r={8} fill="none" stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={1.5} />
            <Circle cx={95} cy={95} r={2.6} fill="#FFFFFF" />
          </Svg>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { alignSelf: 'center' },
  layer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
});

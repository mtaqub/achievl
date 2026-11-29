import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Companion } from '@/breathe/Companion';
import { breathAt, BreathState, cyclesFor, LENGTHS, Pattern, PATTERNS, PROMPTS, sessionSeconds } from '@/breathe/patterns';
import { Btn } from '@/components/Btn';
import { Segmented } from '@/components/controls';
import { Bar } from '@/components/Meter';
import { Panel } from '@/components/Panel';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { useAnimatedValue } from '@/hooks/useAnimatedValue';
import { useToday } from '@/hooks/useToday';
import { useGame } from '@/store/useGame';
import { useTheme } from '@/theme/ThemeProvider';

type Status = 'ready' | 'running' | 'paused' | 'done';

/** Quests that a finished session can count for, best match first. */
const QUEST_TEMPLATES = ['breathe', 'meditate'];

const minutesLabel = (seconds: number) => (seconds < 90 ? `${Math.round(seconds)} s` : `${Math.round(seconds / 60)} min`);

/** Keeps the screen on while mounted; split out because hooks cannot be called conditionally. */
function StayAwake() {
  useKeepAwake('breathe', { suppressDeactivateWarnings: true });
  return null;
}

function nudge(kind: 'phase' | 'done') {
  if (Platform.OS === 'web') return;
  if (kind === 'done') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

export default function Breathe() {
  const { colors } = useTheme();
  const completeQuest = useGame((s) => s.completeQuest);
  const { quests, log } = useToday();
  const [pattern, setPattern] = useState<Pattern>(PATTERNS[0]);
  const [minutes, setMinutes] = useState<(typeof LENGTHS)[number]>(3);
  const [status, setStatus] = useState<Status>('ready');
  const [state, setState] = useState<BreathState | null>(null);
  const open = useAnimatedValue(0.15);
  // Session clock: time already run before the last resume, and when that resume happened.
  const banked = useRef(0);
  const resumedAt = useRef(0);

  const cycles = cyclesFor(pattern, minutes);
  const total = sessionSeconds(pattern, cycles);

  // Before a session, Wisp idles with a small, slow breath of its own.
  useEffect(() => {
    if (status !== 'ready') return;
    const start = Date.now();
    let frame = requestAnimationFrame(function step() {
      open.setValue(0.18 + 0.1 * Math.sin((Date.now() - start) / 1400));
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [open, status]);

  // During a session, every frame sets Wisp from the clock; the text only re-renders when it changes.
  useEffect(() => {
    if (status !== 'running') return;
    let last = '';
    let frame = requestAnimationFrame(function step() {
      const now = breathAt(pattern, cycles, banked.current + Date.now() - resumedAt.current);
      open.setValue(now.openness);
      const key = `${now.done}:${now.cycle}:${now.phaseIndex}:${now.secondsLeft}`;
      if (key !== last) {
        if (last && !now.done && now.secondsLeft === Math.ceil(now.phase.seconds)) nudge('phase');
        last = key;
        setState(now);
      }
      if (now.done) {
        nudge('done');
        setStatus('done');
        return;
      }
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [cycles, open, pattern, status]);

  const start = useCallback(() => {
    banked.current = 0;
    resumedAt.current = Date.now();
    setState(breathAt(pattern, cycles, 0));
    setStatus('running');
  }, [cycles, pattern]);
  const pause = () => {
    banked.current += Date.now() - resumedAt.current;
    setStatus('paused');
  };
  const resume = () => {
    resumedAt.current = Date.now();
    setStatus('running');
  };
  const reset = () => {
    setState(null);
    setStatus('ready');
  };

  const quest = QUEST_TEMPLATES.map((id) => quests.find((q) => q.templateId === id && !log.completions[q.id])).find(Boolean);
  const active = status === 'running' || status === 'paused';

  return (
    <Screen title="Breathe" subtitle={active ? `${pattern.name} · breath ${state?.cycle ?? 1} of ${cycles}` : 'a few slow minutes with Wisp'} back>
      {active && <StayAwake />}
      <Panel>
        <View style={styles.stage}>
          <Companion open={open} />
          <View style={styles.prompt} accessibilityLiveRegion="polite">
            <Txt variant="title" size={24} center>
              {status === 'done' ? 'well done' : state && active ? PROMPTS[state.phase.kind] : 'ready when you are'}
            </Txt>
            <Txt variant="number" size={30} center color={colors.accent}>
              {state && active ? String(state.secondsLeft) : status === 'done' ? '✓' : ' '}
            </Txt>
          </View>
          {active && state && <Bar value={state.overall} color={colors.accent} height={8} />}
        </View>
      </Panel>

      {status === 'ready' && (
        <Panel title="Pattern" icon="weather-windy">
          <View style={styles.block}>
            <Segmented<string>
              wrap
              value={pattern.id}
              onChange={(id) => setPattern(PATTERNS.find((p) => p.id === id) ?? PATTERNS[0])}
              options={PATTERNS.map((p) => ({ value: p.id, label: p.name }))}
            />
            <Txt variant="caption" color="dim">
              {pattern.blurb}
            </Txt>
            <Segmented<string>
              value={String(minutes)}
              onChange={(v) => setMinutes(Number(v) as (typeof LENGTHS)[number])}
              options={LENGTHS.map((m) => ({ value: String(m), label: `${m} min` }))}
            />
            <Txt variant="caption" color="dim">{`${cycles} ${cycles === 1 ? 'breath' : 'breaths'} · ${minutesLabel(total)}`}</Txt>
            <Btn label="Begin" icon="play" onPress={start} />
          </View>
        </Panel>
      )}

      {active && (
        <View style={styles.buttons}>
          {status === 'running' ? (
            <Btn label="Pause" icon="pause" variant="secondary" onPress={pause} style={styles.button} />
          ) : (
            <Btn label="Resume" icon="play" onPress={resume} style={styles.button} />
          )}
          <Btn label="End" icon="stop" variant="secondary" onPress={reset} style={styles.button} accessibilityLabel="End the session" />
        </View>
      )}

      {status === 'done' && (
        <Panel title="Session complete" icon="check-circle">
          <View style={styles.block}>
            <Txt>{`${cycles} ${cycles === 1 ? 'breath' : 'breaths'} of ${pattern.name}, ${minutesLabel(total)}.`}</Txt>
            {quest && <Btn label={`Mark “${quest.title}” done`} icon="check" onPress={() => completeQuest(quest.id)} />}
            <Btn label="Another round" icon="restore" variant={quest ? 'secondary' : 'primary'} onPress={reset} />
          </View>
        </Panel>
      )}

      <Txt variant="caption" color="dim" center>
        Breathe through your nose if you can, and stop if you feel light-headed.
      </Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stage: { gap: 10, alignItems: 'stretch' },
  prompt: { gap: 2, minHeight: 80, justifyContent: 'center' },
  block: { gap: 12 },
  buttons: { flexDirection: 'row', gap: 8 },
  button: { flex: 1 },
});

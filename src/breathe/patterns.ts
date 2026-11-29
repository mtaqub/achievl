/**
 * Breathing patterns and the timing behind a session. Everything the screen shows —
 * the prompt, the countdown and how far open the companion is — comes from
 * `breathAt`, given how long the session has run.
 */
export type PhaseKind = 'in' | 'top' | 'hold' | 'out' | 'rest';

export interface Phase {
  kind: PhaseKind;
  seconds: number;
}

export interface Pattern {
  id: string;
  name: string;
  blurb: string;
  phases: Phase[];
}

export const PATTERNS: Pattern[] = [
  {
    id: 'box',
    name: 'box',
    blurb: 'four counts in, hold, out, hold. steady and even.',
    phases: [
      { kind: 'in', seconds: 4 },
      { kind: 'hold', seconds: 4 },
      { kind: 'out', seconds: 4 },
      { kind: 'rest', seconds: 4 },
    ],
  },
  {
    id: 'calm',
    name: '4-7-8',
    blurb: 'in for four, hold for seven, out slowly for eight. for winding down.',
    phases: [
      { kind: 'in', seconds: 4 },
      { kind: 'hold', seconds: 7 },
      { kind: 'out', seconds: 8 },
    ],
  },
  {
    id: 'even',
    name: 'even',
    blurb: 'about six slow breaths a minute, no holds.',
    phases: [
      { kind: 'in', seconds: 5 },
      { kind: 'out', seconds: 5 },
    ],
  },
  {
    id: 'sigh',
    name: 'double sigh',
    blurb: 'a breath in, a short second sip on top, then a long sigh out.',
    phases: [
      { kind: 'in', seconds: 2.5 },
      { kind: 'top', seconds: 1 },
      { kind: 'out', seconds: 6 },
    ],
  },
];

export const PROMPTS: Record<PhaseKind, string> = {
  in: 'breathe in',
  top: 'sip in a little more',
  hold: 'hold',
  out: 'breathe out',
  rest: 'hold, empty',
};

/** Session lengths offered, in minutes. */
export const LENGTHS = [1, 3, 5] as const;

/** How full the lungs are at the start of a phase, and where the phase takes them. */
const FULL_AFTER_IN = 0.82;

export function patternById(id: string | undefined): Pattern | undefined {
  return PATTERNS.find((p) => p.id === id);
}

export function cycleSeconds(pattern: Pattern): number {
  return pattern.phases.reduce((sum, p) => sum + p.seconds, 0);
}

/** Whole cycles that fit the chosen minutes (at least one), so a session never stops mid-breath. */
export function cyclesFor(pattern: Pattern, minutes: number): number {
  return Math.max(1, Math.round((minutes * 60) / cycleSeconds(pattern)));
}

export function sessionSeconds(pattern: Pattern, cycles: number): number {
  return cycleSeconds(pattern) * cycles;
}

/** Eases in and out, so the companion starts and settles gently. */
export const ease = (t: number) => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, t))) / 2;

export interface BreathState {
  done: boolean;
  phase: Phase;
  phaseIndex: number;
  /** 0–1 through the current phase. */
  progress: number;
  /** Whole seconds left in the current phase, for the countdown (never 0 while running). */
  secondsLeft: number;
  /** 1-based. */
  cycle: number;
  cycles: number;
  /** 0 empty – 1 full: how far the companion's shell is open. */
  openness: number;
  /** 0–1 through the whole session. */
  overall: number;
}

/** Where the lungs are at the end of each phase of the pattern. */
function levels(pattern: Pattern): number[] {
  const hasTop = pattern.phases.some((p) => p.kind === 'top');
  let level = 0;
  return pattern.phases.map((p) => {
    if (p.kind === 'in') level = hasTop ? FULL_AFTER_IN : 1;
    else if (p.kind === 'top') level = 1;
    else if (p.kind === 'out') level = 0;
    return level;
  });
}

export function breathAt(pattern: Pattern, cycles: number, elapsedMs: number): BreathState {
  const total = sessionSeconds(pattern, cycles);
  const elapsed = Math.max(0, elapsedMs / 1000);
  const ends = levels(pattern);

  if (elapsed >= total) {
    const last = pattern.phases.length - 1;
    return { done: true, phase: pattern.phases[last], phaseIndex: last, progress: 1, secondsLeft: 0, cycle: cycles, cycles, openness: ends[last], overall: 1 };
  }

  const length = cycleSeconds(pattern);
  const cycleIndex = Math.floor(elapsed / length);
  let into = elapsed - cycleIndex * length;
  let index = 0;
  while (index < pattern.phases.length - 1 && into >= pattern.phases[index].seconds) {
    into -= pattern.phases[index].seconds;
    index += 1;
  }
  const phase = pattern.phases[index];
  const progress = Math.min(1, into / phase.seconds);
  const from = index === 0 ? ends[ends.length - 1] : ends[index - 1];
  const to = ends[index];

  return {
    done: false,
    phase,
    phaseIndex: index,
    progress,
    secondsLeft: Math.max(1, Math.ceil(phase.seconds - into - 1e-9)),
    cycle: cycleIndex + 1,
    cycles,
    openness: from + (to - from) * ease(progress),
    overall: elapsed / total,
  };
}

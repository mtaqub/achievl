import { breathAt, cycleSeconds, cyclesFor, ease, LENGTHS, patternById, PATTERNS, PROMPTS, sessionSeconds } from '../patterns';

const box = patternById('box')!;
const calm = patternById('calm')!;
const even = patternById('even')!;
const sigh = patternById('sigh')!;
const at = (seconds: number) => seconds * 1000;

describe('patterns', () => {
  it('have unique ids, prompts for every phase and sensible lengths', () => {
    expect(new Set(PATTERNS.map((p) => p.id)).size).toBe(PATTERNS.length);
    for (const pattern of PATTERNS) {
      expect(pattern.phases[0].kind).toBe('in');
      expect(pattern.phases.some((p) => p.kind === 'out')).toBe(true);
      for (const phase of pattern.phases) {
        expect(PROMPTS[phase.kind]).toBeTruthy();
        expect(phase.seconds).toBeGreaterThan(0);
      }
      expect(cycleSeconds(pattern)).toBeGreaterThanOrEqual(8);
      expect(cycleSeconds(pattern)).toBeLessThanOrEqual(20);
    }
    expect(patternById('nope')).toBeUndefined();
  });

  it('fits whole cycles to the chosen minutes', () => {
    expect(cyclesFor(box, 1)).toBe(4); // 16 s cycles
    expect(cyclesFor(calm, 3)).toBe(9); // 19 s cycles
    expect(cyclesFor(even, 5)).toBe(30);
    for (const pattern of PATTERNS) {
      for (const minutes of LENGTHS) {
        const seconds = sessionSeconds(pattern, cyclesFor(pattern, minutes));
        expect(Math.abs(seconds - minutes * 60)).toBeLessThanOrEqual(cycleSeconds(pattern) / 2);
      }
    }
  });

  it('eases smoothly from 0 to 1', () => {
    expect(ease(0)).toBe(0);
    expect(ease(0.5)).toBeCloseTo(0.5);
    expect(ease(1)).toBe(1);
    expect(ease(-1)).toBe(0);
    expect(ease(2)).toBe(1);
  });
});

describe('a session in progress', () => {
  it('walks through each phase with a countdown', () => {
    expect(breathAt(box, 2, 0)).toMatchObject({ done: false, phaseIndex: 0, secondsLeft: 4, cycle: 1, openness: 0 });
    expect(breathAt(box, 2, at(2))).toMatchObject({ phaseIndex: 0, secondsLeft: 2, progress: 0.5 });
    expect(breathAt(box, 2, at(3.2)).secondsLeft).toBe(1);
    expect(breathAt(box, 2, at(4)).phase.kind).toBe('hold');
    expect(breathAt(box, 2, at(9)).phase.kind).toBe('out');
    expect(breathAt(box, 2, at(13)).phase.kind).toBe('rest');
    expect(breathAt(box, 2, at(16))).toMatchObject({ phaseIndex: 0, cycle: 2 });
  });

  it('opens on the way in, stays open on a hold and closes on the way out', () => {
    expect(breathAt(box, 1, at(2)).openness).toBeCloseTo(0.5);
    expect(breathAt(box, 1, at(4)).openness).toBeCloseTo(1);
    expect(breathAt(box, 1, at(6)).openness).toBeCloseTo(1);
    expect(breathAt(box, 1, at(10)).openness).toBeCloseTo(0.5);
    expect(breathAt(box, 1, at(14)).openness).toBeCloseTo(0);
  });

  it('never jumps: openness moves a little at a time all the way through', () => {
    for (const pattern of PATTERNS) {
      let last = breathAt(pattern, 3, 0).openness;
      for (let ms = 50; ms < sessionSeconds(pattern, 3) * 1000; ms += 50) {
        const now = breathAt(pattern, 3, ms).openness;
        expect(Math.abs(now - last)).toBeLessThan(0.05);
        expect(now).toBeGreaterThanOrEqual(0);
        expect(now).toBeLessThanOrEqual(1);
        last = now;
      }
    }
  });

  it('tops up the double sigh in two steps', () => {
    expect(breathAt(sigh, 1, at(2.5)).openness).toBeCloseTo(0.82);
    expect(breathAt(sigh, 1, at(3)).phase.kind).toBe('top');
    expect(breathAt(sigh, 1, at(3.5)).openness).toBeCloseTo(1);
  });

  it('reports overall progress and finishes cleanly', () => {
    expect(breathAt(calm, 2, at(19)).overall).toBeCloseTo(0.5);
    const done = breathAt(calm, 2, at(38));
    expect(done).toMatchObject({ done: true, overall: 1, cycle: 2, secondsLeft: 0, openness: 0 });
    expect(breathAt(calm, 2, at(500)).done).toBe(true);
    expect(breathAt(calm, 2, -500)).toMatchObject({ done: false, phaseIndex: 0 });
  });
});

import { Stars } from '../relics';

/** How hard a pull result should land: the sound and haptic level for its best star tier. */
export function feedbackLevel(stars: number): 0 | 2 | 4 {
  const tier = stars as Stars;
  return tier === 5 ? 4 : tier === 4 ? 2 : 0;
}

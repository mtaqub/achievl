/**
 * Relics: what banner pulls give. Three star tiers, all original items. A relic you
 * already own gains a rank instead, up to `MAX_RANK`.
 */
export type Stars = 3 | 4 | 5;

export interface Relic {
  id: string;
  name: string;
  stars: Stars;
  icon: string;
  paint: readonly [string, string];
  blurb: string;
}

const r = (stars: Stars, slug: string, name: string, icon: string, a: string, b: string, blurb: string): Relic => ({
  id: `relic:${slug}`,
  name,
  stars,
  icon,
  paint: [a, b],
  blurb,
});

export const RELICS: Relic[] = [
  r(5, 'golden-cartridge', 'golden cartridge', 'chip', '#FFE27A', '#B8860B', 'boots first try, every time.'),
  r(5, 'save-crystal', 'save crystal', 'diamond-stone', '#9CF3FF', '#2B6CF0', 'your progress, kept safe.'),
  r(5, 'infinite-continue', 'infinite continue', 'infinity', '#FF9DE2', '#7A2BD6', 'the countdown never reaches zero.'),
  r(5, 'boss-key', 'final boss key', 'key-star', '#FFB347', '#B3261E', 'opens the last door.'),
  r(5, 'phoenix-heart', 'phoenix heart', 'heart-flash', '#FF7A59', '#8E0F2E', 'one more life when it counts.'),
  r(5, 'time-rewinder', 'time rewinder', 'rewind', '#B8F2A0', '#1F8F6B', 'take that last move back.'),
  r(5, 'dragon-disc', 'dragon disc', 'disc', '#C9B8FF', '#3A2E9E', 'disc four of four.'),
  r(5, 'score-crown', 'high score crown', 'crown', '#FFF2A8', '#E08A1E', 'three initials at the top of the list.'),

  r(4, 'turbo-button', 'turbo button', 'fast-forward', '#FF8A8A', '#B3261E', 'hold to go faster.'),
  r(4, 'rumble-core', 'rumble core', 'vibrate', '#B9C6E8', '#4A5C8F', 'you feel every hit.'),
  r(4, 'link-cable', 'link cable', 'cable-data', '#A6E3A1', '#2F7D4F', 'two players, one wire.'),
  r(4, 'memory-brick', 'memory brick', 'sd', '#D0D5DD', '#5B6676', 'fifteen blocks free.'),
  r(4, 'extra-life', 'extra life', 'heart-plus', '#FF9DBB', '#C2255C', 'a spare, just in case.'),
  r(4, 'warp-gate', 'warp gate', 'door-open', '#A5B4FC', '#4338CA', 'skips three worlds.'),
  r(4, 'pause-charm', 'pause charm', 'pause-circle', '#FDE68A', '#B45309', 'breathe. then go again.'),
  r(4, 'cheat-sheet', 'cheat sheet', 'script-text', '#E9D5FF', '#7E22CE', 'up, up, down... the rest is smudged.'),
  r(4, 'boss-map', 'boss map', 'map-marker-star', '#FDBA74', '#9A3412', 'the weak point is marked.'),
  r(4, 'lucky-coin', 'lucky coin', 'circle-multiple', '#FDE047', '#A16207', 'always lands heads.'),
  r(4, 'iron-gauntlet', 'iron gauntlet', 'boxing-glove', '#CBD5E1', '#475569', 'for the hard mode run.'),
  r(4, 'star-shard', 'star shard', 'star-shooting', '#BAE6FD', '#0369A1', 'fell out of the sky box.'),

  r(3, 'worn-pad', 'worn d-pad', 'gamepad', '#B0B8C4', '#5A6472', 'left sticks a little.'),
  r(3, 'spare-battery', 'spare battery', 'battery', '#B5E48C', '#4F772D', 'half charged.'),
  r(3, 'dusty-cartridge', 'dusty cartridge', 'cassette', '#C9C2B8', '#6B6359', 'blow on it first.'),
  r(3, 'tangled-cord', 'tangled cord', 'power-plug', '#B8B8D1', '#5B5F97', 'it was fine in the drawer.'),
  r(3, 'cracked-case', 'cracked case', 'package-variant', '#D4C5A9', '#7F6A45', 'the disc inside is fine.'),
  r(3, 'manual-page', 'manual page', 'file-document', '#E5E7EB', '#6B7280', 'page 12: controls.'),
  r(3, 'sticker-sheet', 'sticker sheet', 'sticker', '#FBCFE8', '#BE185D', 'two already used.'),
  r(3, 'coin-slot', 'coin slot', 'slot-machine', '#FCD34D', '#92400E', 'insert coin.'),
  r(3, 'pixel-potion', 'pixel potion', 'bottle-tonic', '#F9A8D4', '#9D174D', 'restores a little.'),
  r(3, 'wooden-sword', 'wooden sword', 'sword', '#D6B98C', '#7C5A2E', 'it is dangerous to go without one.'),
  r(3, 'tin-shield', 'tin shield', 'shield', '#CBD5E1', '#64748B', 'blocks one hit. maybe.'),
  r(3, 'old-map', 'old map', 'map', '#E7D8B1', '#8A6D3B', 'here be bosses.'),
  r(3, 'bent-antenna', 'bent antenna', 'antenna', '#C7D2FE', '#4F46E5', 'still gets two channels.'),
  r(3, 'loose-screw', 'loose screw', 'screw-flat-top', '#D1D5DB', '#4B5563', 'from somewhere important.'),
];

export const MAX_RANK = 6;

export function relicById(id: string): Relic | undefined {
  return RELICS.find((x) => x.id === id);
}

export function relicsOf(stars: Stars): Relic[] {
  return RELICS.filter((x) => x.stars === stars);
}

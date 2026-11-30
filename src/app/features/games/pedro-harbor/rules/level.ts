/** XP para passar do nível `level` ao seguinte: cada nível pede um pouco mais. */
export function xpToNextLevel(level: number): number {
  return level * 20;
}

export interface LevelProgress {
  readonly level: number;
  readonly xpInLevel: number;
  readonly xpNeeded: number;
}

export function levelProgress(xp: number): LevelProgress {
  let level = 1;
  let remaining = Math.max(0, Math.floor(xp));

  while (remaining >= xpToNextLevel(level)) {
    remaining -= xpToNextLevel(level);
    level += 1;
  }

  return { level, xpInLevel: remaining, xpNeeded: xpToNextLevel(level) };
}

export function levelForXp(xp: number): number {
  return levelProgress(xp).level;
}

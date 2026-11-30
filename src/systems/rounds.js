export function createRoundPlan(round, random = Math.random) {
  const highestTier = Math.min(4, Math.floor((round - 1) / 3));
  const count = 6 + round * 2;
  const queue = Array.from({ length: count }, () => {
    if (random() < 0.5) return highestTier;
    return Math.max(0, highestTier - 1 - (random() < 0.3 ? 1 : 0));
  });

  return {
    queue,
    spawnGap: Math.max(0.22, 0.7 - 0.03 * round)
  };
}

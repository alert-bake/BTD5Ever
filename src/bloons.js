export const BLOONS = [
  { name: "Red", color: "#e53935", speed: 55, hp: 1, childTier: null },
  { name: "Blue", color: "#1e88e5", speed: 70, hp: 1, childTier: 0 },
  { name: "Green", color: "#43a047", speed: 85, hp: 1, childTier: 1 },
  { name: "Yellow", color: "#fdd835", speed: 105, hp: 1, childTier: 2 },
  { name: "Pink", color: "#ec407a", speed: 130, hp: 1, childTier: 3 }
];

export function createBloon(tier, start) {
  const definition = BLOONS[tier];
  if (!definition) throw new RangeError(`Unknown Bloon tier: ${tier}`);

  return {
    tier,
    hp: definition.hp,
    distance: 0,
    slow: 0,
    slowAmount: 0,
    x: start[0],
    y: start[1],
    prevX: start[0],
    prevY: start[1],
    dead: false
  };
}

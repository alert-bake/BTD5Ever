export const BLOONS = [
  { name: "Red", color: "#e53935", speed: 55, hp: 1, reward: 1 },
  { name: "Blue", color: "#1e88e5", speed: 70, hp: 2, reward: 2 },
  { name: "Green", color: "#43a047", speed: 85, hp: 3, reward: 3 },
  { name: "Yellow", color: "#fdd835", speed: 105, hp: 4, reward: 4 },
  { name: "Pink", color: "#ec407a", speed: 130, hp: 5, reward: 5 }
];

export function createBloon(tier, start) {
  return { tier, hp: BLOONS[tier].hp, distance: 0, slow: 0, x: start[0], y: start[1], prevX: start[0], prevY: start[1], dead: false };
}
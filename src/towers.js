export const TOWERS = {
  dart: { name: "Dart Monkey", shortName: "Dart", cost: 200, range: 95, rate: .7, damage: 1, color: "#8d6e63", asset: "dart-monkey" },
  bomb: { name: "Bomb Tower", shortName: "Bomb", cost: 400, range: 105, rate: 1.6, damage: 1, color: "#455a64", asset: "bomb-tower" },
  ice: { name: "Ice Tower", shortName: "Frost", cost: 300, range: 75, rate: 1.7, damage: 0, color: "#4fc3f7", asset: "ice-tower" }
};

export function createTower(type, x, y) {
  const def = TOWERS[type];
  return { id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`, type, x, y,
    level: 1, range: def.range, rate: def.rate, damage: def.damage, cooldown: 0,
    scale: 1, spent: def.cost, path: [0, 0, 0] };
}

export function upgradeCost(tower) {
  return Math.round(TOWERS[tower.type].cost * .8 * tower.level);
}
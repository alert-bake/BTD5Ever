export const TOWERS = {
  dart: {
    name: "Dart Monkey", shortName: "Dart", cost: 200, range: 95, rate: .7,
    damage: 1, color: "#8d6e63", asset: "dart-monkey",
    paths: [
      [
        { name: "Long Range Darts", cost: 100, effect: { range: 15 } },
        { name: "Enhanced Eyesight", cost: 150, effect: { range: 15 } },
        { name: "Spike-O-Pult", cost: 300, effect: { damage: 2, pierce: 4 }, asset: "dart-spike-o-pult" },
        { name: "Juggernaut", cost: 1800, effect: { damage: 5, pierce: 12 }, asset: "dart-juggernaut" }
      ],
      [
        { name: "Quick Shots", cost: 100, effect: { rateMultiplier: .9 } },
        { name: "Very Quick Shots", cost: 250, effect: { rateMultiplier: .8 } },
        { name: "Triple Darts", cost: 400, effect: { projectiles: 3 }, asset: "dart-triple-darts" },
        { name: "Super Monkey Fan Club", cost: 7500, effect: { damage: 1, projectiles: 5 }, asset: "dart-super-monkey-fan-club" }
      ]
    ]
  },
  bomb: { name: "Bomb Tower", shortName: "Bomb", cost: 400, range: 105, rate: 1.6, damage: 1, color: "#455a64", asset: "bomb-tower" },
  ice: { name: "Ice Tower", shortName: "Frost", cost: 300, range: 75, rate: 1.7, damage: 0, color: "#4fc3f7", asset: "ice-tower" }
};

export function createTower(type, x, y) {
  const def = TOWERS[type];
  return {
    id: crypto.randomUUID?.() ?? String(Date.now()) + "-" + Math.random(),
    type, x, y, level: 1, range: def.range, rate: def.rate, damage: def.damage,
    cooldown: 0, scale: 1, spent: def.cost, path: [0, 0],
    projectiles: 1, pierce: 1
  };
}

export function getUpgrade(tower, path) {
  return TOWERS[tower.type]?.paths?.[path - 1]?.[tower.path[path - 1]] ?? null;
}

export function canUpgrade(tower, path) {
  if (!tower || tower.type !== "dart" || (path !== 1 && path !== 2)) return false;
  const current = tower.path[path - 1];
  const other = tower.path[path === 1 ? 1 : 0];
  return current < 4 && (current < 2 || other <= 2);
}

export function upgradeCost(tower, path = 0) {
  if (tower.type === "dart") return getUpgrade(tower, path)?.cost ?? Infinity;
  return Math.round(TOWERS[tower.type].cost * .8 * tower.level);
}

export function getTowerAsset(tower) {
  if (tower.type !== "dart") return TOWERS[tower.type].asset;
  const top = tower.path[0], bottom = tower.path[1];
  if (top >= 4) return "dart-juggernaut";
  if (top >= 3) return "dart-spike-o-pult";
  if (bottom >= 4) return "dart-super-monkey-fan-club";
  if (bottom >= 3) return "dart-triple-darts";
  if (Math.max(top, bottom) >= 2) return "dart-red-headband";
  if (Math.max(top, bottom) >= 1) return "dart-green-headband";
  return "dart-monkey";
}

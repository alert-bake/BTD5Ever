export const PLACEMENT_RULES = Object.freeze({
  minimumTrackDistance: 30,
  minimumTowerDistance: 34,
  selectionRadius: 25
});

export function canPlaceTower(game, x, y) {
  if (y < game.pathTop || y > game.pathBottom + 20) return false;
  if (game.trackGeometry.distanceFrom(x, y) < PLACEMENT_RULES.minimumTrackDistance) return false;

  return !game.towers.some((tower) =>
    Math.hypot(tower.x - x, tower.y - y) < PLACEMENT_RULES.minimumTowerDistance
  );
}

export function findTowerAt(towers, x, y) {
  return [...towers].reverse().find((tower) =>
    Math.hypot(tower.x - x, tower.y - y) < PLACEMENT_RULES.selectionRadius
  ) ?? null;
}

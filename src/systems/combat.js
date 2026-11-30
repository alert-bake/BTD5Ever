import { BLOONS } from "../bloons.js?v=8";
import { POP_HIT_REWARD } from "./economy.js";

export function targetsInRange(bloons, x, y, range) {
  return bloons
    .filter((bloon) => !bloon.dead && Math.hypot(bloon.x - x, bloon.y - y) <= range)
    .sort((a, b) => b.distance - a.distance);
}

export function applyBloonDamage(game, bloon, damage) {
  if (!bloon || bloon.dead || damage <= 0) {
    return { layersPopped: 0, destroyed: Boolean(bloon?.dead) };
  }

  let remaining = damage;
  let layersPopped = 0;

  while (remaining > 0 && !bloon.dead) {
    const layerHealth = Math.max(1, bloon.hp);
    if (remaining < layerHealth) {
      bloon.hp -= remaining;
      remaining = 0;
      break;
    }

    remaining -= layerHealth;
    layersPopped++;
    const childTier = BLOONS[bloon.tier].childTier;

    if (childTier === null) {
      bloon.hp = 0;
      bloon.dead = true;
    } else {
      bloon.tier = childTier;
      bloon.hp = BLOONS[childTier].hp;
    }
  }

  if (layersPopped) game.money += POP_HIT_REWARD * layersPopped;
  return { layersPopped, destroyed: bloon.dead, remainingTier: bloon.dead ? null : bloon.tier };
}

export function resolveProjectileImpact(projectile, bloons, applyDamage) {
  if (projectile.bomb) {
    const radius = projectile.splashRadius ?? 48;
    const damage = projectile.splashDamage ?? projectile.damage;
    let hits = 0;

    for (const bloon of bloons) {
      if (!bloon.dead && Math.hypot(bloon.x - projectile.lx, bloon.y - projectile.ly) <= radius) {
        applyDamage(bloon, damage);
        hits++;
      }
    }
    return hits;
  }

  const radius = projectile.hitRadius ?? 30;
  const candidates = bloons.filter((bloon) =>
    !bloon.dead && Math.hypot(bloon.x - projectile.lx, bloon.y - projectile.ly) <= radius
  );

  if (projectile.target && !projectile.target.dead && !candidates.includes(projectile.target)) {
    candidates.push(projectile.target);
  }

  candidates.sort((a, b) => b.distance - a.distance);
  const pierce = Math.max(1, Math.floor(projectile.pierce ?? 1));
  const victims = candidates.slice(0, pierce);

  for (const bloon of victims) applyDamage(bloon, projectile.damage);
  return victims.length;
}


function segmentCircleHitT(ax, ay, bx, by, cx, cy, radius) {
  const dx = bx - ax, dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1,
    ((cx - ax) * dx + (cy - ay) * dy) / lengthSquared
  ));
  const px = ax + dx * t, py = ay + dy * t;
  return Math.hypot(cx - px, cy - py) <= radius ? t : null;
}

export function resolveProjectileSweep(projectile, bloons, applyDamage) {
  const ax = projectile.prevX ?? projectile.x;
  const ay = projectile.prevY ?? projectile.y;
  const bx = projectile.x, by = projectile.y;
  const radius = projectile.hitRadius ?? 12;
  const hits = [];

  for (const bloon of bloons) {
    if (bloon.dead) continue;
    const t = segmentCircleHitT(ax, ay, bx, by, bloon.x, bloon.y, radius);
    if (t !== null) hits.push({ bloon, t });
  }

  if (!hits.length) return 0;
  hits.sort((a, b) => a.t - b.t);
  const first = hits[0];
  projectile.lx = ax + (bx - ax) * first.t;
  projectile.ly = ay + (by - ay) * first.t;
  return resolveProjectileImpact(projectile, bloons, applyDamage);
}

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

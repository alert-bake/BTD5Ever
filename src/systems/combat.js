import { BLOONS, BLOON_DEFINITIONS, createBloon } from "../bloons.js?v=9";
import { POP_HIT_REWARD } from "./economy.js";

export function targetsInRange(bloons, x, y, range) {
  return bloons
    .filter((bloon) => !bloon.dead && Math.hypot(bloon.x - x, bloon.y - y) <= range)
    .sort((a, b) => b.distance - a.distance);
}

export function applyBloonDamage(game, bloon, damage, damageType = null) {
  if (!bloon || bloon.dead || damage <= 0) return { layersPopped: 0, destroyed: Boolean(bloon?.dead), pierceCost: 0 };
  let remaining = damage, layersPopped = 0;
  const pierceCost = bloon.shielded && (bloon.shieldHealth ?? 0) > 0 ? 3 : 1;

  if (remaining > 0 && bloon.shielded && (bloon.shieldHealth ?? 0) > 0) {
    const absorbed = Math.min(remaining, bloon.shieldHealth);
    bloon.shieldHealth -= absorbed; remaining -= absorbed;
    if (bloon.shieldHealth <= 0) { bloon.shieldHealth = 0; bloon.shielded = false; }
  }
  if (remaining > 0 && bloon.fortification && (bloon.reinforcedHealth ?? 0) > 0) {
    if (damageType && (bloon.immunities ?? []).includes(damageType)) remaining = 0;
    else {
      const mult = damageType && (bloon.susceptibilities ?? []).includes(damageType) ? 2 : 1;
      const applied = Math.min(bloon.reinforcedHealth, remaining * mult);
      bloon.reinforcedHealth -= applied; remaining = Math.max(0, remaining - applied / mult);
    }
    if (bloon.reinforcedHealth <= 0) bloon.reinforcedHealth = 0;
  }

  const hasHealth = Number.isFinite(bloon.health), hasShell = Number.isFinite(bloon.shell);
  const spawned = [];
  if (remaining > 0 && (hasHealth || hasShell)) {
    if (damageType && (bloon.immunities ?? []).includes(damageType)) remaining = 0;
    else {
      const mult = damageType && (bloon.susceptibilities ?? []).includes(damageType) ? 2 : 1;
      const key = hasHealth ? "health" : "shell";
      const applied = Math.min(bloon[key], remaining * mult);
      bloon[key] -= applied; remaining = Math.max(0, remaining - applied / mult);
    }
    if ((hasHealth && bloon.health <= 0) || (!hasHealth && hasShell && bloon.shell <= 0)) {
      if (hasHealth) bloon.health = 0;
      else bloon.shell = 0;
      layersPopped = 1;
    }
  } else if (remaining > 0) {
    // Preserve the classic one-HP layer chain and carry overflow through it.
    while (remaining > 0 && !bloon.dead) {
      const hp = Math.max(1, bloon.hp);
      if (remaining < hp) { bloon.hp -= remaining; remaining = 0; break; }
      remaining -= hp; layersPopped++;
      const children = bloon.children ?? [];
      const childCount = children.reduce((sum, child) => sum + Math.max(0, Math.floor(child.count ?? 1)), 0);
      if (childCount === 1) {
        const child = children.find(item => item.count > 0);
        const next = createBloon(child.type, [bloon.x,bloon.y], {
          distance:bloon.distance, slow:bloon.slow, slowAmount:bloon.slowAmount
        });
        Object.assign(bloon,next); bloon.prevX=bloon.x; bloon.prevY=bloon.y;
      } else {
        bloon.dead = true;
        for (const child of children) for (let i=0;i<Math.max(0,Math.floor(child.count ?? 1));i++) {
          spawned.push(createBloon(child.type,[bloon.x,bloon.y],{distance:bloon.distance,slow:bloon.slow,slowAmount:bloon.slowAmount}));
        }
      }
    }
  }

  // Explicit Health/Shell pools trigger their configured pop result at zero.
  if (layersPopped && (hasHealth || hasShell)) {
    const children = bloon.children ?? [];
    const childCount = children.reduce((sum, child) => sum + Math.max(0, Math.floor(child.count ?? 1)), 0);
    if (childCount === 1) {
      const child = children.find(item => item.count > 0);
      const next = createBloon(child.type,[bloon.x,bloon.y],{distance:bloon.distance,slow:bloon.slow,slowAmount:bloon.slowAmount});
      Object.assign(bloon,next);
      bloon.prevX=bloon.x; bloon.prevY=bloon.y;
    } else {
      bloon.dead = true;
      for (const child of children) for (let i=0;i<Math.max(0,Math.floor(child.count ?? 1));i++) {
        spawned.push(createBloon(child.type,[bloon.x,bloon.y],{distance:bloon.distance,slow:bloon.slow,slowAmount:bloon.slowAmount}));
      }
    }
  }
  if (layersPopped) game.money += POP_HIT_REWARD * layersPopped;
  if (spawned.length && Array.isArray(game.bloons)) game.bloons.push(...spawned);
  return { layersPopped, destroyed: bloon.dead, remainingTier: bloon.dead ? null : bloon.tier, pierceCost, spawned };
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
  let remainingPierce = Math.max(1, Math.floor(projectile.pierce ?? 1));
  let hits = 0;
  for (const bloon of candidates) {
    if (remainingPierce <= 0) break;
    const result = applyDamage(bloon, projectile.damage);
    remainingPierce -= result?.pierceCost ?? (bloon.shielded && (bloon.shieldHealth ?? 0) > 0 ? 3 : 1);
    hits++;
  }
  return hits;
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

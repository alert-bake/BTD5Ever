import { TOWERS, createTower, upgradeCost, getUpgrade, canUpgrade, applyUpgradeEffect } from "./towers.js?v=9";
import { BLOONS, createBloon } from "./bloons.js?v=7";
import { Track } from "./world/track.js";
import { createRoundPlan } from "./systems/rounds.js";
import {
  POP_HIT_REWARD, getRoundClearReward, getSellRefund, getLeakDamage,
  loadBestRound, saveBestRound
} from "./systems/economy.js";
import { canPlaceTower, findTowerAt } from "./systems/placement.js";
import { targetsInRange, applyBloonDamage, resolveProjectileImpact, resolveProjectileSweep } from "./systems/combat.js?v=2";

export class Game {
  constructor() {
    this.width = 390;
    this.height = 844;
    this.money = 650;
    this.lives = 40;
    this.round = 0;
    this.best = loadBestRound();

    this.bloons = [];
    this.towers = [];
    this.projectiles = [];
    this.particles = [];

    this.active = false;
    this.queue = [];
    this.spawnTimer = 0;
    this.spawnGap = 0.7;
    this.nextRoundTimer = 4;
    this.speed = 1;

    this.selected = null;
    this.placing = null;
    this.gameOver = false;
    this.state = "menu";
    this.shake = 0;
    this.floaters = [];
    this.message = "";
    this.pointer = null;

    this.trackGeometry = new Track();
    this.track = this.trackGeometry.points;
    this.cumulative = this.trackGeometry.cumulative;
    this.trackLength = this.trackGeometry.length;
    this.pathTop = 105;
    this.pathBottom = 614;
    this.scale = 1;
    this.onChange = () => {};
  }

  resize() {
    this.scale = innerWidth / 390;
    this.width = 390;
    this.height = innerHeight / this.scale;
    this.trackGeometry.resize(this.width, this.height);
    this.pathTop = this.trackGeometry.top;
    this.pathBottom = this.trackGeometry.bottom;
    this.track = this.trackGeometry.points;
    this.cumulative = this.trackGeometry.cumulative;
    this.trackLength = this.trackGeometry.length;
  }

  positionAt(distance) {
    return this.trackGeometry.positionAt(distance);
  }

  distanceFromTrack(x, y) {
    return this.trackGeometry.distanceFrom(x, y);
  }

  canPlace(x, y) {
    return canPlaceTower(this, x, y);
  }

  place(type, x, y) {
    const definition = TOWERS[type];
    if (!definition || this.money < definition.cost || !this.canPlace(x, y)) return false;

    this.money -= definition.cost;
    this.towers.push(createTower(type, x, y));
    this.selected = this.towers.at(-1);
    this.placing = null;
    this.onChange();
    return true;
  }

  selectAt(x, y) {
    const tower = findTowerAt(this.towers, x, y);
    this.selected = tower === this.selected ? null : tower;
    this.placing = null;
    this.onChange();
    return this.selected;
  }

  clearSelection() {
    const changed = this.selected !== null || this.placing !== null;
    this.selected = null;
    this.placing = null;
    if (changed) this.onChange();
    return changed;
  }

  upgrade(tower = this.selected, path = 0) {
    if (!tower) return false;

    if (tower.type === "dart") {
      if (!canUpgrade(tower, path)) return false;
      const upgrade = getUpgrade(tower, path);
      const cost = upgradeCost(tower, path);
      if (this.money < cost) return false;

      this.money -= cost;
      tower.spent += cost;
      tower.path[path - 1]++;

      applyUpgradeEffect(tower, upgrade.effect);
      tower.level = tower.path[0] + tower.path[1] + tower.path[2] + tower.path[3];
    } else {
      if (tower.level >= 3) return false;
      const cost = upgradeCost(tower);
      if (this.money < cost) return false;

      this.money -= cost;
      tower.spent += cost;
      tower.level++;
      tower.range *= 1.12;
      tower.attackSpeed *= 1 / 0.82;
      if (tower.type !== "ice" && tower.level !== 2) tower.damage++;
    }

    tower.scale = 1.5;
    this.onChange();
    return true;
  }

  sell(tower = this.selected) {
    if (!tower) return false;
    this.money += getSellRefund(tower.spent);
    this.towers = this.towers.filter((item) => item !== tower);
    this.selected = null;
    this.onChange();
    return true;
  }

  start() {
    if (this.state !== "menu") return false;
    this.state = "playing";
    this.nextRoundTimer = 0;
    this.onChange();
    return true;
  }

  togglePause() {
    if (this.state === "playing") this.state = "paused";
    else if (this.state === "paused") this.state = "playing";
    else return false;
    this.selected = null;
    this.placing = null;
    this.onChange();
    return true;
  }

  restart() {
    if (this.state !== "gameOver") return false;

    this.money = 650;
    this.lives = 40;
    this.round = 0;
    this.bloons = [];
    this.towers = [];
    this.projectiles = [];
    this.particles = [];
    this.active = false;
    this.queue = [];
    this.spawnTimer = 0;
    this.spawnGap = 0.7;
    this.nextRoundTimer = 0;
    this.speed = 1;
    this.selected = null;
    this.placing = null;
    this.gameOver = false;
    this.state = "playing";
    this.shake = 0;
    this.floaters = [];
    this.message = "";
    this.pointer = null;
    this.onChange();
    return true;
  }

  beginRound() {
    this.round++;
    this.active = true;
    const plan = createRoundPlan(this.round);
    this.queue = plan.queue;
    this.spawnGap = plan.spawnGap;
    this.spawnTimer = 0;
  }

  pop(bloon, damage) {
    return applyBloonDamage(this, bloon, damage);
  }

  finishRound() {
    this.active = false;
    this.nextRoundTimer = 4;
    const reward = getRoundClearReward(this.round);
    this.money += reward;
    this.message = "Round " + this.round + " cleared! +$" + reward;

    if (this.round > this.best) {
      this.best = this.round;
      saveBestRound(this.best);
    }
  }

  leak(bloon) {
    bloon.dead = true;
    this.lives -= getLeakDamage(bloon.tier);
    if (this.lives <= 0) {
      this.lives = 0;
      this.gameOver = true;
      this.state = "gameOver";
    }
  }

  update(dt) {
    if (this.state !== "playing") return;

    for (const bloon of this.bloons) {
      bloon.prevX = bloon.x;
      bloon.prevY = bloon.y;
    }
    for (const projectile of this.projectiles) {
      projectile.prevX = projectile.x;
      projectile.prevY = projectile.y;
    }

    const step = dt * this.speed;
    if (!this.active) {
      this.nextRoundTimer -= step;
      if (this.nextRoundTimer <= 0) this.beginRound();
    } else if (this.queue.length) {
      this.spawnTimer -= step;
      if (this.spawnTimer <= 0) {
        this.bloons.push(createBloon(this.queue.shift(), this.track[0]));
        this.spawnTimer = this.spawnGap;
      }
    } else if (!this.bloons.length) {
      this.finishRound();
    }

    for (const bloon of this.bloons) {
      const speed = BLOONS[bloon.tier].speed *
        (bloon.slow > 0 ? 1 - (bloon.slowAmount ?? 0.5) : 1);
      bloon.slow = Math.max(0, bloon.slow - step);
      bloon.distance += speed * step;

      if (bloon.distance >= this.trackLength) {
        this.leak(bloon);
      } else {
        [bloon.x, bloon.y] = this.positionAt(bloon.distance);
      }
    }

    // A leak can end the run during this tick. Do not let towers or projectiles
    // continue acting after the terminal state has been reached.
    if (this.state !== "playing") {
      this.bloons = this.bloons.filter((bloon) => !bloon.dead);
      return;
    }

    for (const tower of this.towers) {
      tower.cooldown -= step;
      tower.scale += (1 - tower.scale) * Math.min(1, step * 10);
      tower.burstTimer -= step;

      const targets = targetsInRange(this.bloons, tower.x, tower.y, tower.range);

      const target = targets[0];
      const inBurst = tower.burstRemaining > 0;
      const burstReady = inBurst && tower.burstTimer <= 0 && target;
      const newBurstReady = !inBurst && tower.cooldown <= 0 && target;
      if (!burstReady && !newBurstReady) continue;

      tower.scale = 1.25;
      if (newBurstReady) tower.burstRemaining = Math.max(0, tower.burstCount - 1);
      else tower.burstRemaining = Math.max(0, tower.burstRemaining - 1);

      if (tower.burstRemaining === 0) {
        tower.cooldown = 1 / Math.max(0.001, tower.attackSpeed) + tower.attackCooldown;
      }
      tower.burstTimer = tower.burstInterval;

      if (tower.type === "ice") {
        for (const bloon of this.bloons) {
          if (!bloon.dead && Math.hypot(bloon.x - tower.x, bloon.y - tower.y) <= tower.range) {
            bloon.slow = Math.max(bloon.slow, tower.slowDuration);
            bloon.slowAmount = Math.max(bloon.slowAmount ?? 0, tower.slowAmount);
            if (tower.level > 1) applyBloonDamage(this, bloon, 1);
          }
        }
      } else if (tower.type === "dart") {
        for (let i = 0; i < tower.projectileCount; i++) {
          const victim = targets[i % targets.length];
          this.projectiles.push({
            x: tower.x, y: tower.y, prevX: tower.x, prevY: tower.y,
            target: victim, lx: victim.x, ly: victim.y,
            damage: tower.damage, bomb: false, pierce: tower.pierce,
            speed: tower.projectileSpeed, life: tower.projectileLifetime
          });
        }
      } else {
        this.projectiles.push({
          x: tower.x, y: tower.y, prevX: tower.x, prevY: tower.y,
          target, lx: target.x, ly: target.y,
          damage: tower.damage, bomb: true, pierce: tower.pierce,
          speed: tower.projectileSpeed, life: tower.projectileLifetime,
          splashRadius: tower.splashRadius, splashDamage: tower.splashDamage
        });
      }
    }

    for (const projectile of this.projectiles) {
      projectile.life = (projectile.life ?? 2) - step;
      if (projectile.life <= 0) {
        projectile.done = true;
        continue;
      }

      if (projectile.target && !projectile.target.dead) {
        projectile.lx = projectile.target.x;
        projectile.ly = projectile.target.y;
      }

      const dx = projectile.lx - projectile.x;
      const dy = projectile.ly - projectile.y;
      const distance = Math.hypot(dx, dy);
      const velocity = (projectile.speed ?? (projectile.bomb ? 300 : 480)) * step;

      if (distance <= velocity + 6) {
        projectile.done = true;
        resolveProjectileImpact(projectile, this.bloons, (bloon, damage) =>
          applyBloonDamage(this, bloon, damage)
        );
      } else if (distance > 0) {
        projectile.x += dx / distance * velocity;
        projectile.y += dy / distance * velocity;
        if (resolveProjectileSweep(projectile, this.bloons, (bloon, damage) =>
          applyBloonDamage(this, bloon, damage)
        ) > 0) projectile.done = true;
      }
    }

    this.projectiles = this.projectiles.filter((projectile) => !projectile.done);
    this.bloons = this.bloons.filter((bloon) => !bloon.dead);
  }
}

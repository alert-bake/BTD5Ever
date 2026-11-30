import test from "node:test";
import assert from "node:assert/strict";
import { Track } from "../src/world/track.js";
import { createRoundPlan } from "../src/systems/rounds.js";
import {
  POP_HIT_REWARD, getRoundClearReward, getSellRefund, getLeakDamage,
  loadBestRound, saveBestRound
} from "../src/systems/economy.js";

test("track geometry starts at the first point and ends at its total length", () => {
  const track = new Track().resize(390, 844);
  assert.deepEqual(track.positionAt(0), track.points[0]);
  assert.deepEqual(track.positionAt(track.length), track.points.at(-1));
  assert.ok(track.distanceFrom(...track.points[0]) < 0.001);
  assert.ok(track.length > 0);
});

test("round plans preserve the existing wave size and spawn pacing", () => {
  const plan = createRoundPlan(1, () => 0);
  assert.equal(plan.queue.length, 8);
  assert.ok(plan.queue.every((tier) => tier === 0));
  assert.ok(Math.abs(plan.spawnGap - 0.67) < 1e-9);
});

test("round plans cap Bloon tiers at Pink", () => {
  const plan = createRoundPlan(30, () => 0);
  assert.equal(plan.queue.length, 66);
  assert.ok(plan.queue.every((tier) => tier >= 0 && tier <= 4));
});

test("economy rules remain centralized and deterministic", () => {
  assert.equal(getRoundClearReward(5), 140);
  assert.equal(getSellRefund(200), 140);
  assert.equal(getLeakDamage(4), 5);

  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value)
  };
  assert.equal(loadBestRound(storage), 0);
  saveBestRound(12, storage);
  assert.equal(loadBestRound(storage), 12);
});


import { BLOONS, createBloon } from "../src/bloons.js?v=9";
import { createTower, canUpgrade, applyUpgradeEffect } from "../src/towers.js";
import { applyBloonDamage, resolveProjectileImpact } from "../src/systems/combat.js";

test("Bloon definitions form a single-child layer chain", () => {
  assert.deepEqual(BLOONS.map((bloon) => bloon.childTier), [null, 0, 1, 2, 3]);
  assert.ok(BLOONS.every((bloon) => bloon.hp === 1));
});

test("popping a layer transforms the same Bloon into its child", () => {
  const bloon = createBloon(4, [10, 20]);
  const result = applyBloonDamage({ money: 0 }, bloon, 1);

  assert.equal(result.layersPopped, 1);
  assert.equal(result.remainingTier, 3);
  assert.equal(bloon.tier, 3);
  assert.equal(bloon.dead, false);
  assert.deepEqual([bloon.x, bloon.y], [10, 20]);
});

test("damage overflow can pop multiple layers in one hit", () => {
  const game = { money: 0 };
  const bloon = createBloon(4, [0, 0]);
  const result = applyBloonDamage(game, bloon, 3);

  assert.equal(result.layersPopped, 3);
  assert.equal(bloon.tier, 1);
  assert.equal(bloon.dead, false);
  assert.equal(game.money, POP_HIT_REWARD * 3);
});

test("enough damage destroys every layer and awards once per layer", () => {
  const game = { money: 0 };
  const bloon = createBloon(4, [0, 0]);
  const result = applyBloonDamage(game, bloon, 5);

  assert.equal(result.layersPopped, 5);
  assert.equal(result.destroyed, true);
  assert.equal(bloon.dead, true);
  assert.equal(game.money, 10);
});

test("dart projectile pierce affects distinct Bloons in furthest-first order", () => {
  const first = createBloon(0, [0, 0]);
  const second = createBloon(0, [5, 0]);
  const third = createBloon(0, [8, 0]);
  first.distance = 10;
  second.distance = 30;
  third.distance = 20;
  const hitOrder = [];

  const hits = resolveProjectileImpact({
    bomb: false, lx: 0, ly: 0, target: first, damage: 1, pierce: 2
  }, [first, second, third], (bloon) => {
    hitOrder.push(bloon);
    bloon.dead = true;
  });

  assert.equal(hits, 2);
  assert.deepEqual(hitOrder, [second, third]);
  assert.equal(first.dead, false);
});


import { resolveProjectileSweep } from "../src/systems/combat.js";

test("projectile sweep detects Bloons crossed between simulation ticks", () => {
  const bloon = createBloon(0, [50, 0]);
  const projectile = {
    prevX: 0, prevY: 0, x: 100, y: 0,
    lx: 100, ly: 0, damage: 1, pierce: 1, bomb: false, hitRadius: 12
  };
  const hits = resolveProjectileSweep(projectile, [bloon], (target) => { target.dead = true; });
  assert.equal(hits, 1);
  assert.equal(bloon.dead, true);
  assert.ok(projectile.lx <= 50);
});

test("projectile sweep ignores Bloons outside its travel segment", () => {
  const bloon = createBloon(0, [50, 30]);
  const hits = resolveProjectileSweep({
    prevX: 0, prevY: 0, x: 100, y: 0,
    lx: 100, ly: 0, damage: 1, pierce: 1, bomb: false, hitRadius: 12
  }, [bloon], (target) => { target.dead = true; });
  assert.equal(hits, 0);
  assert.equal(bloon.dead, false);
});


import { Game } from "../src/game.js";

test("application state transitions gate simulation updates", () => {
  const game = new Game();
  assert.equal(game.state, "menu");
  assert.equal(game.start(), true);
  assert.equal(game.state, "playing");
  assert.equal(game.togglePause(), true);
  assert.equal(game.state, "paused");
  const before = game.nextRoundTimer;
  game.update(1);
  assert.equal(game.nextRoundTimer, before);
  assert.equal(game.togglePause(), true);
  assert.equal(game.state, "playing");
  assert.equal(game.start(), false);
});


test("restart starts a clean run without erasing the saved best round", () => {
  const game = new Game();
  game.best = 17;
  game.money = 12;
  game.lives = 0;
  game.round = 9;
  game.towers.push({ type: "dart" });
  game.bloons.push({ tier: 4 });
  game.projectiles.push({ damage: 99 });
  game.state = "gameOver";

  assert.equal(game.restart(), true);
  assert.equal(game.state, "playing");
  assert.equal(game.state, "playing");
  assert.equal(game.money, 650);
  assert.equal(game.lives, 40);
  assert.equal(game.round, 0);
  assert.equal(game.best, 17);
  assert.equal(game.towers.length, 0);
  assert.equal(game.bloons.length, 0);
  assert.equal(game.projectiles.length, 0);
  assert.equal(game.nextRoundTimer, 0);
  assert.equal(game.speed, 1);
  assert.equal(game.restart(), false);
});


test("Dart Monkey upgrade paths use four-slot notation", () => {
  const tower = createTower("dart", 10, 20);
  assert.deepEqual(tower.path, [0, 0, 0, 0]);
  assert.equal(canUpgrade(tower, 1), true);
  assert.equal(canUpgrade(tower, 2), true);
  assert.equal(canUpgrade(tower, 3), false);
  assert.equal(canUpgrade(tower, 4), false);
});

test("upgrade effects apply every declared supported stat", () => {
  const tower = createTower("dart", 10, 20);
  const beforeSpeed = tower.attackSpeed;
  applyUpgradeEffect(tower, {
    range: 25,
    attackSpeedMultiplier: 1.5,
    damage: 2,
    projectileCount: 3,
    pierce: 4,
    camoDetection: true,
    leadDamage: true,
    ability: "test-ability"
  });
  assert.equal(tower.range, 120);
  assert.equal(tower.attackSpeed, beforeSpeed * 1.5);
  assert.equal(tower.damage, 3);
  assert.equal(tower.projectileCount, 3);
  assert.equal(tower.pierce, 4);
  assert.equal(tower.camoDetection, true);
  assert.equal(tower.leadDamage, true);
  assert.equal(tower.ability, "test-ability");
});


test("tower selection toggles off and placement mode never starts implicitly", () => {
  const game = new Game();
  assert.equal(game.placing, null);
  const tower = { x: 100, y: 100, type: "dart" };
  game.towers.push(tower);

  assert.equal(game.selectAt(100, 100), tower);
  assert.equal(game.selected, tower);
  assert.equal(game.placing, null);

  assert.equal(game.selectAt(100, 100), null);
  assert.equal(game.selected, null);
  assert.equal(game.placing, null);
});

test("pausing clears tower selection and placement mode", () => {
  const game = new Game();
  game.start();
  game.selected = { type: "dart" };
  game.placing = "dart";

  assert.equal(game.togglePause(), true);
  assert.equal(game.state, "paused");
  assert.equal(game.selected, null);
  assert.equal(game.placing, null);

  assert.equal(game.togglePause(), true);
  assert.equal(game.state, "playing");
  assert.equal(game.selected, null);
  assert.equal(game.placing, null);
});


test("game over is represented by the application state only", () => {
  const game = new Game();
  game.lives = 1;
  game.leak(createBloon(0, [0, 0]));

  assert.equal(game.state, "gameOver");
  assert.equal("gameOver" in game, false);
});


import { normalizeBloonLayer } from "../src/bloons.js?v=9";

test("BloonLayer parses a named child and count", () => {
  assert.deepEqual(normalizeBloonLayer("Green-bloon:3"), [{ type: "Green-bloon", count: 3 }]);
});

test("custom multi-child BloonLayer creates three child entities", () => {
  const game = { money: 0, bloons: [] };
  const bloon = createBloon("Pink", [12, 24], { Health: 1, BloonLayer: "Green:3" });
  const result = applyBloonDamage(game, bloon, 1);
  assert.equal(result.destroyed, true);
  assert.equal(game.bloons.length, 3);
  assert.ok(game.bloons.every(child => child.type === "Green"));
});

test("Health reaching zero triggers its configured children", () => {
  const game = { money: 0, bloons: [] };
  const bloon = createBloon("Red", [0, 0], { Health: 2, BloonLayer: "Blue:2" });
  applyBloonDamage(game, bloon, 2);
  assert.equal(bloon.dead, true);
  assert.equal(game.bloons.length, 2);
});

test("Shell without Health is its own kill threshold", () => {
  const game = { money: 0, bloons: [] };
  const bloon = createBloon("Red", [0, 0], { Shell: 2, BloonLayer: "Green:1" });
  applyBloonDamage(game, bloon, 2);
  assert.equal(bloon.type, "Green");
  assert.equal(bloon.dead, false);
  assert.equal(game.bloons.length, 0);
});

test("shield absorbs first and its interaction costs three pierce", () => {
  const game = { money: 0, bloons: [] };
  const bloon = createBloon("Red", [0, 0], { Shielded: true, ShieldHealth: 1, Health: 1, BloonLayer: "Blue:1" });
  const result = applyBloonDamage(game, bloon, 1);
  assert.equal(result.pierceCost, 3);
  assert.equal(bloon.shielded, false);
  assert.equal(bloon.health, 1);
});

test("legacy layer overflow still pops multiple tiers", () => {
  const game = { money: 0, bloons: [] };
  const bloon = createBloon(4, [0, 0]);
  const result = applyBloonDamage(game, bloon, 3);
  assert.equal(result.layersPopped, 3);
  assert.equal(bloon.tier, 1);
});


import { registerBloonDefinition } from "../src/bloons.js?v=9";

test("registered custom Bloons support self-referencing BloonLayer", () => {
  registerBloonDefinition({ name: "RecursiveTest", children: [{ type: "RecursiveTest", count: 1 }] });
  const game = { money: 0, bloons: [] };
  const bloon = createBloon("RecursiveTest", [0, 0], { Health: 1 });
  const result = applyBloonDamage(game, bloon, 1);
  assert.equal(result.destroyed, false);
  assert.equal(bloon.type, "RecursiveTest");
  assert.equal(game.bloons.length, 0);
});

test("registered custom Bloons can be used as multi-child results", () => {
  registerBloonDefinition({ name: "ChildTest", children: [] });
  const game = { money: 0, bloons: [] };
  const bloon = createBloon("Red", [0, 0], { Health: 1, BloonLayer: "ChildTest:3" });
  applyBloonDamage(game, bloon, 1);
  assert.equal(game.bloons.length, 3);
  assert.ok(game.bloons.every(child => child.type === "ChildTest"));
});

import test from "node:test";
import assert from "node:assert/strict";
import { Track } from "../src/world/track.js";
import { createRoundPlan } from "../src/systems/rounds.js";
import {
  getRoundClearReward, getSellRefund, getLeakDamage,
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

export const POP_HIT_REWARD = 2;
export const SELL_REFUND_RATE = 0.7;

export function getRoundClearReward(round) {
  return 100 + round * 8;
}

export function getSellRefund(spent) {
  return Math.round(spent * SELL_REFUND_RATE);
}

export function getLeakDamage(tier) {
  return tier + 1;
}

export function loadBestRound(storage) {
  try {
    const source = storage ?? globalThis.localStorage;
    return Number(source?.getItem("btd5ever.best") || 0) || 0;
  } catch {
    return 0;
  }
}

export function saveBestRound(best, storage) {
  try {
    const target = storage ?? globalThis.localStorage;
    target?.setItem("btd5ever.best", String(best));
  } catch {
    // Best-round persistence is optional in restricted browser contexts.
  }
}

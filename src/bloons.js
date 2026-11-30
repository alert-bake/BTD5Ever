export const BLOONS = [
  { name: "Red", color: "#e53935", speed: 55, hp: 1, childTier: null, children: [] },
  { name: "Blue", color: "#1e88e5", speed: 70, hp: 1, childTier: 0, children: [{ type: "Red", count: 1 }] },
  { name: "Green", color: "#43a047", speed: 85, hp: 1, childTier: 1, children: [{ type: "Blue", count: 1 }] },
  { name: "Yellow", color: "#fdd835", speed: 105, hp: 1, childTier: 2, children: [{ type: "Green", count: 1 }] },
  { name: "Pink", color: "#ec407a", speed: 130, hp: 1, childTier: 3, children: [{ type: "Yellow", count: 1 }] }
];
export const BLOON_DEFINITIONS = Object.fromEntries(BLOONS.flatMap((definition, tier) => [
  [definition.name, { ...definition, tier }],
  [`${definition.name}-bloon`, { ...definition, tier }]
]));
export function normalizeBloonLayer(layer) {
  if (Array.isArray(layer)) return layer.map(child => ({ type: child.type ?? child.bloon, count: Math.max(0, Math.floor(child.count ?? 1)) }));
  if (typeof layer !== "string") throw new TypeError("BloonLayer must be a type:count string or child array");
  const match = layer.match(/^(.+?)(?::(\\d+))?$/);
  if (!match) throw new TypeError(`Invalid BloonLayer: ${layer}`);
  return [{ type: match[1], count: Math.max(0, Number(match[2] ?? 1)) }];
}
export function registerBloonDefinition(definition) {
  if (!definition || typeof definition.name !== "string" || !definition.name.trim()) {
    throw new TypeError("A Bloon definition needs a non-empty name");
  }
  const normalized = {
    color: "#e53935", speed: 55, hp: 1, children: [],
    ...definition,
    children: (definition.children ?? []).map(child => ({ ...child }))
  };
  BLOON_DEFINITIONS[normalized.name] = normalized;
  return normalized;
}
export function resolveBloonDefinition(type) {
  if (typeof type === "number") return BLOONS[type] ? { ...BLOONS[type], tier: type } : null;
  if (typeof type === "string") return BLOON_DEFINITIONS[type] ?? null;
  return type && typeof type === "object" ? type : null;
}
export function createBloon(type, start, attributes = {}) {
  const definition = resolveBloonDefinition(type);
  if (!definition) throw new RangeError(`Unknown Bloon type: ${String(type)}`);
  const bloon = {
    tier: definition.tier ?? null, type: definition.name, name: definition.name,
    color: definition.color, speed: definition.speed ?? 55, hp: definition.hp ?? 1,
    children: (definition.children ?? (definition.childTier == null ? [] : [{ type: BLOONS[definition.childTier].name, count: 1 }])).map(child => ({ ...child })),
    distance: 0, slow: 0, slowAmount: 0, x: start[0], y: start[1],
    prevX: start[0], prevY: start[1], dead: false, ...attributes
  };
  const aliases = { Health:"health", Shell:"shell", Fortification:"fortification", ReinforcedHealth:"reinforcedHealth", Immunities:"immunities", Susceptibilities:"susceptibilities", Regrow:"regrow", Camo:"camo", SuperCamo:"superCamo", Shielded:"shielded", ShieldHealth:"shieldHealth", Quantum:"quantum" };
  for (const [source,target] of Object.entries(aliases)) if (attributes[source] !== undefined) bloon[target] = Array.isArray(attributes[source]) ? [...attributes[source]] : attributes[source];
  if (attributes.BloonLayer !== undefined) bloon.children = normalizeBloonLayer(attributes.BloonLayer);
  return bloon;
}

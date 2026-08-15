const DAY_MS = 86400000;
const PARAMETER_KEYS = [
  "softness",
  "stability",
  "sensitivity",
  "warmth",
  "openness",
  "layering",
  "luminosity",
];

const EMOTION_SIGNATURES = {
  calm:       { softness: 0.35, stability: 1, sensitivity: 0.2, warmth: 0.35, openness: 0.55, layering: 0.2, luminosity: 0.75 },
  tired:      { softness: 1, stability: 0.35, sensitivity: 0.45, warmth: 0.5, openness: 0.2, layering: 0.55, luminosity: 0.2 },
  anxious:    { softness: 0.25, stability: 0.4, sensitivity: 1, warmth: 0.25, openness: 0.25, layering: 0.8, luminosity: 0.45 },
  low:        { softness: 0.7, stability: 0.3, sensitivity: 0.65, warmth: 0.3, openness: 0.2, layering: 1, luminosity: 0.25 },
  comforted:  { softness: 0.7, stability: 0.45, sensitivity: 0.35, warmth: 1, openness: 0.9, layering: 0.45, luminosity: 0.65 },
};

const IMMEDIATE_STATES = {
  calm: { posture: "open", motion: "slow_breathe", light: "even", texture: "clear" },
  tired: { posture: "supported", motion: "slow_sink", light: "dim_warm", texture: "soft" },
  anxious: { posture: "guarded", motion: "gathering", light: "stable_core", texture: "fine_ripple" },
  low: { posture: "lowered", motion: "stay_near", light: "small_nearby", texture: "deep_layer" },
  comforted: { posture: "sheltering", motion: "gentle_open", light: "inner_warm", texture: "enveloping" },
};

function clamp(value, min = 0, max = 100) {
  return Math.min(max, Math.max(min, value));
}

function localDayKey(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function createGrowthImpact(emotionKey, secondaryEmotionKey = null) {
  const primary = EMOTION_SIGNATURES[emotionKey] || EMOTION_SIGNATURES.calm;
  const secondary = secondaryEmotionKey ? EMOTION_SIGNATURES[secondaryEmotionKey] : null;

  return Object.fromEntries(
    PARAMETER_KEYS.map((key) => [
      key,
      Number((primary[key] * 0.8 + (secondary?.[key] || 0) * 0.2).toFixed(3)),
    ]),
  );
}

export function createImmediateState(memory, now = new Date()) {
  if (!memory) return null;
  const createdAt = new Date(memory.createdAt);
  if (Number.isNaN(createdAt.getTime())) return null;
  const expiresAt = new Date(createdAt.getTime() + DAY_MS);
  if (expiresAt <= now) return null;

  return {
    emotionKey: memory.emotionKey,
    secondaryEmotionKey: memory.secondaryEmotionKey || null,
    reactionCode: memory.reactionCode || null,
    startedAt: createdAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
    remainingRatio: Number(clamp((expiresAt - now) / DAY_MS, 0, 1).toFixed(3)),
    ...(IMMEDIATE_STATES[memory.emotionKey] || IMMEDIATE_STATES.calm),
  };
}

function groupByDay(memories) {
  return memories.reduce((groups, memory) => {
    const key = localDayKey(memory.createdAt);
    if (!key) return groups;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(memory);
    return groups;
  }, new Map());
}

function calculateLongTermShape(memories) {
  const totals = Object.fromEntries(PARAMETER_KEYS.map((key) => [key, 0]));
  let totalWeight = 0;

  for (const dailyMemories of groupByDay(memories).values()) {
    dailyMemories
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
      .forEach((memory, index) => {
        // The first two expressions of a day matter most; further entries taper sharply.
        const weight = index < 2 ? 1 : 0.2 / Math.sqrt(index);
        const impact = memory.growthImpact || createGrowthImpact(
          memory.emotionKey,
          memory.secondaryEmotionKey,
        );
        PARAMETER_KEYS.forEach((key) => {
          totals[key] += (impact[key] || 0) * weight;
        });
        totalWeight += weight;
      });
  }

  if (totalWeight === 0) {
    return Object.fromEntries(PARAMETER_KEYS.map((key) => [key, 0]));
  }

  const expressionDepth = Math.min(1, Math.log2(1 + totalWeight) / 5);
  return Object.fromEntries(
    PARAMETER_KEYS.map((key) => {
      const tendency = totals[key] / totalWeight;
      return [key, Math.round(clamp(12 + tendency * 68 + expressionDepth * 20))];
    }),
  );
}

function relationshipStage({ uniqueDays, effectiveMemories, spanDays }) {
  if (effectiveMemories === 0) return "awakening";
  if (uniqueDays >= 30 && effectiveMemories >= 45 && spanDays >= 45) return "symbiosis";
  if (uniqueDays >= 14 && effectiveMemories >= 22 && spanDays >= 21) return "resonance";
  if (uniqueDays >= 5 && effectiveMemories >= 8) return "recognition";
  return "approaching";
}

export function buildGrowthProfile(memories, now = new Date()) {
  const validMemories = memories
    .filter((memory) => memory?.createdAt)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const groups = groupByDay(validMemories);
  const uniqueDays = groups.size;
  const effectiveMemories = [...groups.values()].reduce(
    (total, entries) => total + Math.min(entries.length, 2),
    0,
  );
  const firstAt = validMemories[0] ? new Date(validMemories[0].createdAt) : null;
  const lastAt = validMemories.at(-1) ? new Date(validMemories.at(-1).createdAt) : null;
  const spanDays = firstAt && lastAt
    ? Math.max(1, Math.floor((lastAt - firstAt) / DAY_MS) + 1)
    : 0;
  const relationshipScore = Math.round(clamp(
    uniqueDays * 3 + effectiveMemories * 1.25 + Math.min(spanDays, 90) * 0.35,
  ));
  const latestMemory = validMemories.at(-1) || null;

  return {
    version: 1,
    relationshipStage: relationshipStage({ uniqueDays, effectiveMemories, spanDays }),
    relationshipScore,
    uniqueDays,
    effectiveMemories,
    spanDays,
    longTermShape: calculateLongTermShape(validMemories),
    immediateState: createImmediateState(latestMemory, now),
    updatedAt: now.toISOString(),
  };
}

function mixColor(from, to, ratio) {
  return from.map((value, index) => Math.round(value + (to[index] - value) * ratio));
}

export function buildGrowthVisuals(longTermShape, immediateState = null) {
  const shape = Object.fromEntries(
    PARAMETER_KEYS.map((key) => [key, clamp((longTermShape?.[key] || 0) / 100, 0, 1)]),
  );
  const warmthColor = mixColor([218, 229, 244], [255, 216, 190], shape.warmth);
  const glowLow = 0.28 + shape.luminosity * 0.3;
  const glowHigh = 0.55 + shape.luminosity * 0.35;
  const particleCount = Math.round(clamp(2 + shape.layering * 9 + shape.sensitivity * 7, 2, 18));

  return {
    particleCount,
    showParticles: particleCount >= 8,
    immediateClass: immediateState?.motion
      ? `lifeform-immediate--${immediateState.motion}`
      : "",
    style: {
      "--growth-float-duration": `${(6.2 + shape.stability * 3.8).toFixed(2)}s`,
      "--growth-float-distance": `${Math.round(18 - shape.stability * 8 - shape.softness * 2)}px`,
      "--growth-glow-low": glowLow.toFixed(3),
      "--growth-glow-high": glowHigh.toFixed(3),
      "--growth-glow-scale-low": (0.9 + shape.openness * 0.06).toFixed(3),
      "--growth-glow-scale-high": (1.02 + shape.openness * 0.12).toFixed(3),
      "--growth-glow-color": `rgba(${warmthColor.join(", ")}, ${(0.24 + shape.warmth * 0.3).toFixed(3)})`,
      "--growth-shadow-alpha": (0.08 + shape.luminosity * 0.1).toFixed(3),
      "--growth-layer-opacity": (shape.layering * 0.34).toFixed(3),
      "--growth-layer-scale": (0.86 + shape.openness * 0.28).toFixed(3),
      "--growth-layer-scale-outer": (0.94 + shape.openness * 0.3).toFixed(3),
      "--growth-particle-size": `${(2.5 + shape.sensitivity * 2.5).toFixed(2)}px`,
      "--growth-particle-distance": `${Math.round(150 + shape.openness * 70)}px`,
      "--growth-particle-opacity": (0.2 + shape.sensitivity * 0.42).toFixed(3),
      "--growth-softness": shape.softness.toFixed(3),
    },
  };
}

export { PARAMETER_KEYS };

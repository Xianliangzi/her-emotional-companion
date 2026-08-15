import assert from "node:assert/strict";
import {
  buildGrowthProfile,
  buildGrowthVisuals,
  createGrowthImpact,
  createImmediateState,
  PARAMETER_KEYS,
} from "../src/utils/growthEngine.js";

function memory(dayOffset, index = 0, emotionKey = "calm") {
  return {
    id: `${dayOffset}-${index}`,
    createdAt: new Date(Date.UTC(2026, 0, 1 + dayOffset, 8, index)).toISOString(),
    emotionKey,
    secondaryEmotionKey: null,
    reactionCode: `${emotionKey}_test`,
    growthImpact: createGrowthImpact(emotionKey),
  };
}

function memoriesAcrossDays(dayOffsets, perDay = 1, emotions = ["calm"]) {
  return dayOffsets.flatMap((day, dayIndex) =>
    Array.from({ length: perDay }, (_, index) =>
      memory(day, index, emotions[(dayIndex + index) % emotions.length]),
    ),
  );
}

const empty = buildGrowthProfile([], new Date("2026-01-01T12:00:00Z"));
assert.equal(empty.relationshipStage, "awakening");
assert.equal(empty.relationshipScore, 0);

const spam = buildGrowthProfile(
  memoriesAcrossDays([0], 20, ["anxious"]),
  new Date("2026-01-01T12:00:00Z"),
);
assert.equal(spam.effectiveMemories, 2);
assert.equal(spam.relationshipStage, "approaching");

const recognition = buildGrowthProfile(
  memoriesAcrossDays([0, 1, 2, 3, 4], 2, ["calm", "tired"]),
  new Date("2026-01-05T12:00:00Z"),
);
assert.equal(recognition.relationshipStage, "recognition");

const resonanceDays = Array.from({ length: 14 }, (_, index) => index * 2);
const resonance = buildGrowthProfile(
  memoriesAcrossDays(resonanceDays, 2, ["calm", "anxious", "low"]),
  new Date("2026-01-28T12:00:00Z"),
);
assert.equal(resonance.relationshipStage, "resonance");

const symbiosisDays = Array.from({ length: 30 }, (_, index) => index * 2);
const symbiosis = buildGrowthProfile(
  memoriesAcrossDays(symbiosisDays, 2, ["calm", "tired", "comforted", "low"]),
  new Date("2026-03-01T12:00:00Z"),
);
assert.equal(symbiosis.relationshipStage, "symbiosis");

PARAMETER_KEYS.forEach((key) => {
  assert.ok(symbiosis.longTermShape[key] >= 0 && symbiosis.longTermShape[key] <= 100);
});
assert.notDeepEqual(
  buildGrowthProfile(memoriesAcrossDays([0, 1, 2], 1, ["calm"])).longTermShape,
  buildGrowthProfile(memoriesAcrossDays([0, 1, 2], 1, ["anxious"])).longTermShape,
);

const recentMemory = memory(0, 0, "tired");
assert.ok(createImmediateState(recentMemory, new Date("2026-01-01T12:00:00Z")));
assert.equal(createImmediateState(recentMemory, new Date("2026-01-03T12:00:00Z")), null);

const quietVisuals = buildGrowthVisuals(
  { softness: 20, stability: 90, sensitivity: 10, warmth: 20, openness: 20, layering: 10, luminosity: 20 },
);
const expressiveVisuals = buildGrowthVisuals(
  { softness: 80, stability: 30, sensitivity: 90, warmth: 90, openness: 85, layering: 90, luminosity: 90 },
  { motion: "gentle_open" },
);
assert.ok(expressiveVisuals.particleCount > quietVisuals.particleCount);
assert.notEqual(expressiveVisuals.style["--growth-glow-color"], quietVisuals.style["--growth-glow-color"]);
assert.equal(expressiveVisuals.immediateClass, "lifeform-immediate--gentle_open");

console.log("growth engine: all checks passed");

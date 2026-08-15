import assert from "node:assert/strict";
import { buildMemoryIntelligence } from "../src/utils/memoryIntelligenceEngine.js";

function memory(id, day, theme, emotionKey, isImportant = false) {
  return {
    id,
    createdAt: `2026-01-${String(day).padStart(2, "0")}T08:00:00.000Z`,
    responseTheme: theme,
    emotionKey,
    isImportant,
  };
}

const sameDaySpam = [
  memory("a", 1, "work", "anxious"),
  memory("b", 1, "work", "anxious"),
  memory("c", 1, "work", "low"),
];
const spamResult = buildMemoryIntelligence(sameDaySpam, new Date("2026-01-04T09:00:00Z"));
assert.equal(spamResult.marks.some((mark) => mark.type === "recurring_theme"), false);

const history = [
  memory("first", 1, "work", "anxious"),
  memory("second", 3, "work", "low", true),
  memory("third", 6, "work", "calm"),
  memory("friend", 7, "relationship", "comforted"),
];
const result = buildMemoryIntelligence(history, new Date("2026-01-08T09:00:00Z"));
assert.ok(result.marks.some((mark) => mark.type === "first_voice"));
assert.ok(result.marks.some((mark) => mark.type === "important"));
assert.ok(result.marks.some((mark) => mark.type === "recurring_theme"));
assert.ok(result.marks.some((mark) => mark.type === "turning_point"));
assert.equal(result.connections.first[0].type, "shared_theme");
assert.deepEqual(result.connections.friend, []);
assert.ok(result.autonomousEvent);
assert.match(result.autonomousEvent.id, /^2026-01-08:/);

console.log("memory intelligence: all checks passed");

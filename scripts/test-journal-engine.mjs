import assert from "node:assert/strict";
import { buildJournalReviews, createJournalExport, groupMemoriesByDay } from "../src/utils/journalEngine.js";

const memories = [
  { id: "1", createdAt: "2026-08-16T08:00:00+08:00", text: "今天", emotionKey: "calm", emotionLabel: "平静", isImportant: true },
  { id: "2", createdAt: "2026-08-10T08:00:00+08:00", text: "那天", emotionKey: "tired", emotionLabel: "疲惫" },
];
assert.equal(Object.keys(groupMemoriesByDay(memories)).length, 2);
const reviews = buildJournalReviews(memories, new Date("2026-08-16T12:00:00+08:00"));
assert.equal(reviews.week.count, 2);
assert.equal(reviews.month.importantCount, 1);
const exported = createJournalExport(memories, { stage: "awakening", stageLabel: "初醒" }, new Date("2026-08-16T12:00:00Z"));
assert.equal(exported.memories.length, 2);
assert.equal(exported.format, "her.journal");
console.log("journal engine: all checks passed");

const DAY = 24 * 60 * 60 * 1000;

function validDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function localDateKey(value) {
  const date = validDate(value);
  if (!date) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function groupMemoriesByDay(memories) {
  return memories.reduce((groups, memory) => {
    const key = localDateKey(memory.createdAt);
    if (!key) return groups;
    if (!groups[key]) groups[key] = [];
    groups[key].push(memory);
    return groups;
  }, {});
}

function summarizePeriod(memories, label) {
  const ordered = memories
    .filter((memory) => validDate(memory.createdAt))
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const emotionCounts = ordered.reduce((counts, memory) => {
    const key = memory.emotionLabel || "未命名";
    counts[key] = (counts[key] || 0) + 1;
    return counts;
  }, {});
  const leadingEmotion = Object.entries(emotionCounts).sort((a, b) => b[1] - a[1])[0];
  const important = ordered.filter((memory) => memory.isImportant);

  return {
    label,
    count: ordered.length,
    activeDays: new Set(ordered.map((memory) => localDateKey(memory.createdAt))).size,
    leadingEmotion: leadingEmotion ? { label: leadingEmotion[0], count: leadingEmotion[1] } : null,
    importantCount: important.length,
    firstMemory: ordered[0] || null,
    latestMemory: ordered.at(-1) || null,
  };
}

export function buildJournalReviews(memories, now = new Date()) {
  const current = validDate(now) || new Date();
  const weekStart = new Date(current.getTime() - 6 * DAY);
  weekStart.setHours(0, 0, 0, 0);
  const monthStart = new Date(current.getFullYear(), current.getMonth(), 1);
  const beforeTomorrow = new Date(current);
  beforeTomorrow.setHours(24, 0, 0, 0);
  const within = (memory, start) => {
    const date = validDate(memory.createdAt);
    return date && date >= start && date < beforeTomorrow;
  };

  return {
    week: summarizePeriod(memories.filter((memory) => within(memory, weekStart)), "过去七日"),
    month: summarizePeriod(memories.filter((memory) => within(memory, monthStart)), "这个月"),
  };
}

export function createJournalExport(memories, profile, exportedAt = new Date()) {
  return {
    format: "her.journal",
    version: 1,
    exportedAt: exportedAt.toISOString(),
    dataNotice: "包含你写下的心声、情绪选择、她的回应、成长快照和记忆标记。生成图片仅记录其地址。",
    profile: {
      stage: profile?.stageKey || profile?.stage || null,
      stageLabel: profile?.stageLabel || null,
      memoryCount: memories.length,
      longTermShape: profile?.longTermShape || null,
    },
    memories: memories.map((memory) => ({
      id: memory.id,
      createdAt: memory.createdAt,
      text: memory.text || "",
      emotionKey: memory.emotionKey,
      emotionLabel: memory.emotionLabel,
      secondaryEmotionKey: memory.secondaryEmotionKey || null,
      emotionDefinition: memory.emotionDefinition,
      responseTitle: memory.responseTitle,
      responseText: memory.responseText,
      reactionCode: memory.reactionCode,
      isImportant: memory.isImportant === true,
      generatedImage: memory.generatedImage || null,
      stateSnapshot: memory.stateSnapshot || null,
      growthImpact: memory.growthImpact || null,
    })),
  };
}

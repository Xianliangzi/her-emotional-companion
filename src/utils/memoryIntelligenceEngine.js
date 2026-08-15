const THEME_LABELS = {
  work: "那些关于工作与承担的声音",
  relationship: "那些关于关系与靠近的声音",
  loneliness: "那些独自停留过的声音",
  self_doubt: "那些怀疑自己的时刻",
  uncertainty: "那些还没有答案的时刻",
  body: "身体发出的细微信号",
  general: "一些彼此靠近的心声",
};

const HEAVY_EMOTIONS = new Set(["anxious", "low", "tired"]);
const OPEN_EMOTIONS = new Set(["calm", "comforted"]);

function dayKey(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function sortOldestFirst(memories) {
  return [...memories].sort(
    (first, second) => new Date(first.createdAt) - new Date(second.createdAt),
  );
}

function groupByTheme(memories) {
  return memories.reduce((groups, memory) => {
    const theme = memory.responseTheme || "general";
    if (!groups.has(theme)) groups.set(theme, []);
    groups.get(theme).push(memory);
    return groups;
  }, new Map());
}

function buildConnections(memories) {
  const connections = Object.fromEntries(memories.map((memory) => [memory.id, []]));

  for (const [theme, themedMemories] of groupByTheme(memories)) {
    if (theme === "general" || themedMemories.length < 2) continue;
    const ordered = sortOldestFirst(themedMemories);
    ordered.forEach((memory, index) => {
      const related = ordered
        .filter((_, candidateIndex) => candidateIndex !== index)
        .sort(
          (first, second) =>
            Math.abs(new Date(first.createdAt) - new Date(memory.createdAt)) -
            Math.abs(new Date(second.createdAt) - new Date(memory.createdAt)),
        )
        .slice(0, 3)
        .map((item) => item.id);
      connections[memory.id].push({
        type: "shared_theme",
        theme,
        label: THEME_LABELS[theme],
        memoryIds: related,
      });
    });
  }

  return connections;
}

function firstVoiceMark(memories) {
  const first = sortOldestFirst(memories)[0];
  if (!first) return null;
  return {
    id: `first_voice:${first.id}`,
    type: "first_voice",
    title: "第一段声音",
    description: "她从这里开始有了与你有关的记忆。",
    createdAt: first.createdAt,
    memoryIds: [first.id],
    theme: first.responseTheme || "general",
  };
}

function importantMarks(memories) {
  return memories.filter((memory) => memory.isImportant).map((memory) => ({
    id: `important:${memory.id}`,
    type: "important",
    title: "你想让她记得",
    description: "这段心声被你亲自留成了一枚印记。",
    createdAt: memory.createdAt,
    memoryIds: [memory.id],
    theme: memory.responseTheme || "general",
  }));
}

function recurringThemeMarks(memories) {
  const marks = [];
  for (const [theme, entries] of groupByTheme(memories)) {
    if (theme === "general") continue;
    const days = new Set(entries.map((memory) => dayKey(memory.createdAt)).filter(Boolean));
    if (days.size < 3) continue;
    const ordered = sortOldestFirst(entries);
    marks.push({
      id: `recurring_theme:${theme}`,
      type: "recurring_theme",
      title: "反复来到这里的声音",
      description: `她把${THEME_LABELS[theme]}放到了一起。`,
      createdAt: ordered.at(-1).createdAt,
      memoryIds: ordered.map((memory) => memory.id),
      theme,
    });
  }
  return marks;
}

function turningPointMarks(memories) {
  const marks = [];
  for (const [theme, entries] of groupByTheme(memories)) {
    if (theme === "general" || entries.length < 2) continue;
    const ordered = sortOldestFirst(entries);
    for (let index = 1; index < ordered.length; index += 1) {
      const previous = ordered[index - 1];
      const current = ordered[index];
      if (
        HEAVY_EMOTIONS.has(previous.emotionKey) &&
        OPEN_EMOTIONS.has(current.emotionKey) &&
        dayKey(previous.createdAt) !== dayKey(current.createdAt)
      ) {
        marks.push({
          id: `turning_point:${theme}:${current.id}`,
          type: "turning_point",
          title: "同一个声音，有了一点变化",
          description: `她注意到${THEME_LABELS[theme]}这一次落下来的方式不同了。`,
          createdAt: current.createdAt,
          memoryIds: [previous.id, current.id],
          theme,
        });
        break;
      }
    }
  }
  return marks;
}

function buildAutonomousEvent(marks, memories, now) {
  const newestMark = [...marks].sort(
    (first, second) => new Date(second.createdAt) - new Date(first.createdAt),
  )[0];
  const latestMemory = sortOldestFirst(memories).at(-1);

  if (newestMark) {
    return {
      id: `${dayKey(now)}:${newestMark.id}`,
      type: "memory_arrangement",
      text: newestMark.description,
      markId: newestMark.id,
      memoryIds: newestMark.memoryIds,
    };
  }

  if (latestMemory) {
    return {
      id: `${dayKey(now)}:latest:${latestMemory.id}`,
      type: "memory_observation",
      text: "她正在替你保管最近留下的那段声音。",
      markId: null,
      memoryIds: [latestMemory.id],
    };
  }

  return null;
}

export function buildMemoryIntelligence(memories, now = new Date()) {
  const validMemories = memories.filter((memory) => memory?.id && memory?.createdAt);
  const marks = [
    firstVoiceMark(validMemories),
    ...importantMarks(validMemories),
    ...recurringThemeMarks(validMemories),
    ...turningPointMarks(validMemories),
  ].filter(Boolean);

  return {
    version: 1,
    connections: buildConnections(validMemories),
    marks,
    autonomousEvent: buildAutonomousEvent(marks, validMemories, now),
    updatedAt: now.toISOString(),
  };
}

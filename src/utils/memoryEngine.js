import { DEFAULT_EMOTION, emotionData } from "../data/emotionData.js";

const LIFEFORM_FALLBACK_IMAGE = "/assets/lifeform/lifeform_idle.png";
const TIRED_FALLBACK_IMAGE = "/assets/lifeform/lifeform_low.png";

const imageStylePrompt = [
  "Create one emotional memory image in the same visual language as the reference image.",
  "A quiet white inner space, soft mist, minimal surreal architecture, pale light, delicate translucent textures.",
  "No people, no text, no readable symbols, no logo.",
  "The image should feel like a private diary memory photo: quiet, intimate, low contrast, cinematic, gently held.",
  "Keep the palette pale and restrained, with soft material details and enough negative space.",
].join(" ");

const emotionKeywords = {
  comforted: [
    "想被安慰",
    "安慰",
    "抱抱",
    "陪陪",
    "委屈",
    "不想一个人",
    "想有人陪",
    "需要你",
  ],
  tired: ["疲惫", "好累", "累了", "很累", "没力气", "困", "想睡", "倦", "撑不住"],
  anxious: ["焦虑", "紧张", "不安", "担心", "心慌", "慌", "害怕", "烦躁", "失眠"],
  low: ["低落", "难过", "失落", "沮丧", "难受", "空", "想哭", "心酸", "郁闷"],
  calm: ["平静", "安静", "还好", "没事", "轻松", "稳定", "平和", "放松", "ok"],
};

const emotionImagePrompts = {
  calm:
    "Emotion: calm. Scene: a still white tide, a soft horizon, slow air, quiet layered light.",
  tired:
    "Emotion: tired. Scene: dim glow, slow sinking fabric, softened structures, gentle weight and rest.",
  anxious:
    "Emotion: anxious. Scene: suspended thin threads, a slightly unstable white room, fragile floating structures, one small stable light in the distance.",
  low:
    "Emotion: low. Scene: an empty pale room, lowered light, sunken soft shapes, a small trace of warmth left behind.",
  comforted:
    "Emotion: needing comfort. Scene: soft opening forms, protected space, warm inner light, quiet shelter.",
};

const stageMeta = {
  empty: {
    label: "初见",
    lifeformLabel: "静静待机",
    description: "她还在等你把第一句心声交给她。",
    variant: "distant",
    image: LIFEFORM_FALLBACK_IMAGE,
  },
  approaching: {
    label: "靠近",
    lifeformLabel: "开始靠近",
    description: "她已经记住了一些声音，正在慢慢靠近你。",
    variant: "near",
    image: "/assets/lifeform/lifeform_calm.png",
  },
  familiar: {
    label: "熟悉",
    lifeformLabel: "开始认得你",
    description: "她能从最近的心声里认出你的情绪纹理。",
    variant: "near",
  },
  bonded: {
    label: "共生",
    lifeformLabel: "与你共振",
    description: "她的形态开始顺着你的记忆和情绪呼吸。",
    variant: "resonating",
    image: "/assets/lifeform/lifeform_resonating.png",
  },
};

function getEmotion(emotionKey) {
  return emotionData[emotionKey] || emotionData[DEFAULT_EMOTION];
}

function getLifeformImage(emotionKey) {
  const emotion = getEmotion(emotionKey);

  return (
    emotion.lifeformImage ||
    (emotionKey === "tired" ? TIRED_FALLBACK_IMAGE : LIFEFORM_FALLBACK_IMAGE)
  );
}

function createImagePrompt({ text, emotionKey }) {
  const emotionPrompt =
    emotionImagePrompts[emotionKey] || emotionImagePrompts[DEFAULT_EMOTION];
  const memoryText = String(text || "").trim();
  const textInstruction = memoryText
    ? `User memory text for emotional interpretation: "${memoryText}". Do not render the text literally; translate it into abstract space, light, texture, and composition.`
    : "No user memory text was provided; keep the scene abstract and emotionally restrained.";

  return `${imageStylePrompt} ${emotionPrompt} ${textInstruction}`;
}

function getLocalDateKey(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function previousDateKey(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() - 1);

  return getLocalDateKey(date.toISOString());
}

function sortMemories(memories) {
  return [...memories].sort((a, b) => {
    const first = new Date(a.createdAt).getTime();
    const second = new Date(b.createdAt).getTime();

    return second - first;
  });
}

function countStreak(memories) {
  const dayKeys = sortMemories(memories)
    .map((memory) => getLocalDateKey(memory.createdAt))
    .filter(Boolean);
  const uniqueDays = [...new Set(dayKeys)];

  if (uniqueDays.length === 0) {
    return 0;
  }

  let streak = 1;
  let cursor = uniqueDays[0];

  while (uniqueDays.includes(previousDateKey(cursor))) {
    cursor = previousDateKey(cursor);
    streak += 1;
  }

  return streak;
}

function getStageKey(closeness, totalMemories) {
  if (totalMemories === 0) {
    return "empty";
  }

  if (closeness < 35) {
    return "approaching";
  }

  if (closeness < 88) {
    return "familiar";
  }

  return "bonded";
}

export function detectEmotionKey(text) {
  const normalizedText = String(text || "").trim().toLowerCase();
  const scores = Object.entries(emotionKeywords).map(
    ([emotionKey, keywords]) => {
      const score = keywords.reduce((total, keyword) => {
        if (!normalizedText.includes(keyword.toLowerCase())) {
          return total;
        }

        return total + (keyword.length >= 3 ? 2 : 1);
      }, 0);

      return [emotionKey, score];
    },
  );

  const [emotionKey, score] = scores.sort((a, b) => b[1] - a[1])[0];

  return score > 0 ? emotionKey : DEFAULT_EMOTION;
}

export function normalizeMemory(memory) {
  const emotionKey = memory.emotionKey || DEFAULT_EMOTION;
  const emotion = getEmotion(emotionKey);

  return {
    ...memory,
    emotionKey,
    emotionLabel: memory.emotionLabel || emotion.label,
    responseTitle: memory.responseTitle || emotion.responseTitle,
    responseText: memory.responseText || emotion.responseText,
    emotionImage: memory.emotionImage || emotion.emotionImage,
    emotionImageTitle: memory.emotionImageTitle || emotion.imageTitle,
    imagePrompt:
      memory.imagePrompt || createImagePrompt({ text: memory.text, emotionKey }),
    referenceImage: memory.referenceImage || emotion.emotionImage,
    generatedImage: memory.generatedImage || null,
    imageGenerationStatus:
      memory.imageGenerationStatus || (memory.generatedImage ? "ready" : "legacy"),
    lifeformImage: memory.lifeformImage || getLifeformImage(emotionKey),
    lifeformStageLabel: memory.lifeformStageLabel || "当时的她",
    closeness: Number.isFinite(memory.closeness) ? memory.closeness : 0,
  };
}

export function buildLifeformProfile(memories) {
  const normalizedMemories = sortMemories(memories.map(normalizeMemory));
  const latestMemory = normalizedMemories[0];
  const totalMemories = normalizedMemories.length;
  const uniqueDays = new Set(
    normalizedMemories
      .map((memory) => getLocalDateKey(memory.createdAt))
      .filter(Boolean),
  ).size;
  const streakDays = countStreak(normalizedMemories);
  const memoryScore = Math.min(totalMemories, 30) * 1.5;
  const dayScore = uniqueDays * 5;
  const streakScore = streakDays * 3;
  const closeness =
    totalMemories === 0
      ? 0
      : Math.min(100, Math.round(memoryScore + dayScore + streakScore));
  const stageKey = getStageKey(closeness, totalMemories);
  const meta = stageMeta[stageKey];
  const recentEmotionKey = latestMemory?.emotionKey || DEFAULT_EMOTION;

  return {
    totalMemories,
    uniqueDays,
    streakDays,
    closeness,
    stageKey,
    stageLabel: meta.label,
    lifeformStageLabel: meta.lifeformLabel,
    stageDescription: meta.description,
    lifeformImage: meta.image || getLifeformImage(recentEmotionKey),
    lifeformVariant: meta.variant,
    showParticles: stageKey === "bonded",
    recentEmotionKey,
    recentEmotionLabel: latestMemory?.emotionLabel || "尚未生成",
    recentStatus: latestMemory?.responseTitle || "她还没有收到你的心声。",
    recentResponse: latestMemory?.responseText || "把第一句话交给她之后，这里会开始留下痕迹。",
    latestMemory,
  };
}

export function createMemory({ text, emotionKey, profile }) {
  const emotion = getEmotion(emotionKey);
  const createdAt = new Date().toISOString();

  return normalizeMemory({
    id: `${createdAt}-${Math.random().toString(16).slice(2)}`,
    createdAt,
    emotionKey,
    emotionLabel: emotion.label,
    responseTitle: emotion.responseTitle,
    responseText: emotion.responseText,
    emotionImage: emotion.emotionImage,
    emotionImageTitle: emotion.imageTitle,
    imagePrompt: createImagePrompt({ text, emotionKey }),
    referenceImage: emotion.emotionImage,
    generatedImage: null,
    imageGenerationStatus: "pending",
    lifeformImage: profile.lifeformImage,
    lifeformStageLabel: profile.lifeformStageLabel,
    stageLabel: profile.stageLabel,
    closeness: profile.closeness,
    text,
  });
}

import { DEFAULT_EMOTION, emotionData } from "../data/emotionData.js";
import { getReactionForEmotion } from "../data/reactionData.js";
import { createResponse } from "./responseEngine.js";
import {
  buildGrowthProfile,
  buildGrowthVisuals,
  createGrowthImpact,
} from "./growthEngine.js";
import { buildMemoryIntelligence } from "./memoryIntelligenceEngine.js";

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
  awakening: {
    label: "初醒",
    lifeformLabel: "静静待机",
    description: "她还没有完整的样子，正在等待第一段心声。",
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
  recognition: {
    label: "认得",
    lifeformLabel: "开始认得你",
    description: "她能从最近的心声里认出你的情绪纹理。",
    variant: "near",
  },
  resonance: {
    label: "共鸣",
    lifeformLabel: "与你共振",
    description: "不同时间留下的声音，开始在她身上彼此回应。",
    variant: "resonating",
    image: "/assets/lifeform/lifeform_resonating.png",
  },
  symbiosis: {
    label: "共生",
    lifeformLabel: "因你而完整",
    description: "她已经长成只属于你们共同记忆的形态。",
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
  // Raw diary text must never be forwarded to an image provider. A deployed
  // response API may later replace this with a server-generated redacted prompt.
  return `${imageStylePrompt} ${emotionPrompt} Keep the scene abstract and do not include readable text, names, locations, or identity details.`;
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
  const reaction = getReactionForEmotion(emotionKey);

  return {
    ...memory,
    emotionKey,
    detectedEmotionKey: memory.detectedEmotionKey || emotionKey,
    secondaryEmotionKey: memory.secondaryEmotionKey || null,
    emotionConfirmed: memory.emotionConfirmed === true,
    emotionDefinition: memory.emotionDefinition || "legacy",
    emotionLabel: memory.emotionLabel || emotion.label,
    responseTitle: memory.responseTitle || emotion.responseTitle,
    responseText: memory.responseText || emotion.responseText,
    responseMode: memory.responseMode || "legacy",
    responseTheme: memory.responseTheme || "general",
    responseAnchor: memory.responseAnchor || null,
    responseVariant: Number.isFinite(memory.responseVariant) ? memory.responseVariant : 0,
    isImportant: memory.isImportant === true,
    emotionImage: memory.emotionImage || emotion.emotionImage,
    emotionImageTitle: memory.emotionImageTitle || emotion.imageTitle,
    reactionCode: memory.reactionCode || reaction.code,
    reactionLabel: memory.reactionLabel || reaction.label,
    reactionAction: memory.reactionAction || reaction.action,
    reactionCopy: memory.reactionCopy || reaction.copy,
    reactionAsset: memory.reactionAsset || reaction.assetPath,
    growthImpact:
      memory.growthImpact || createGrowthImpact(emotionKey, memory.secondaryEmotionKey),
    imagePrompt:
      memory.imagePrompt || createImagePrompt({ text: memory.text, emotionKey }),
    referenceImage: memory.referenceImage || emotion.emotionImage,
    generatedImage: memory.generatedImage || null,
    imageGenerationStatus:
      memory.imageGenerationStatus || (memory.generatedImage ? "ready" : "legacy"),
    persistenceStatus: memory.persistenceStatus || "saved",
    stateSnapshot: memory.stateSnapshot || {
      lifeformImage: memory.lifeformImage || getLifeformImage(emotionKey),
      lifeformStageLabel: memory.lifeformStageLabel || "当时的她",
      stageLabel: memory.stageLabel || "",
      closeness: Number.isFinite(memory.closeness) ? memory.closeness : 0,
      emotionKey,
      reactionCode: memory.reactionCode || reaction.code,
    },
    lifeformImage: memory.lifeformImage || getLifeformImage(emotionKey),
    lifeformStageLabel: memory.lifeformStageLabel || "当时的她",
    closeness: Number.isFinite(memory.closeness) ? memory.closeness : 0,
  };
}

export function buildLifeformProfile(memories) {
  const normalizedMemories = sortMemories(memories.map(normalizeMemory));
  const latestMemory = normalizedMemories[0];
  const totalMemories = normalizedMemories.length;
  const growthProfile = buildGrowthProfile(normalizedMemories);
  const memoryIntelligence = buildMemoryIntelligence(normalizedMemories);
  const uniqueDays = growthProfile.uniqueDays;
  const streakDays = countStreak(normalizedMemories);
  const closeness = growthProfile.relationshipScore;
  const stageKey = growthProfile.relationshipStage;
  const meta = stageMeta[stageKey];
  const recentEmotionKey = latestMemory?.emotionKey || DEFAULT_EMOTION;
  const growthVisuals = buildGrowthVisuals(
    growthProfile.longTermShape,
    growthProfile.immediateState,
  );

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
    showParticles: stageKey === "resonance" || stageKey === "symbiosis",
    growthProfile,
    longTermShape: growthProfile.longTermShape,
    immediateState: growthProfile.immediateState,
    growthVisuals,
    memoryIntelligence,
    memoryMarks: memoryIntelligence.marks,
    memoryConnections: memoryIntelligence.connections,
    autonomousEvent: memoryIntelligence.autonomousEvent,
    recentEmotionKey,
    recentEmotionLabel: latestMemory?.emotionLabel || "尚未生成",
    recentStatus: latestMemory?.responseTitle || "她还没有收到你的心声。",
    recentResponse: latestMemory?.responseText || "把第一句话交给她之后，这里会开始留下痕迹。",
    latestMemory,
  };
}

export function createMemory({
  text,
  emotionKey,
  detectedEmotionKey,
  secondaryEmotionKey,
  emotionConfirmed,
  emotionDefinition,
  profile,
}) {
  const emotion = getEmotion(emotionKey);
  const reaction = getReactionForEmotion(emotionKey);
  const response = createResponse({ text, emotionKey, emotionDefinition });
  const growthImpact = createGrowthImpact(emotionKey, secondaryEmotionKey);
  const createdAt = new Date().toISOString();

  return normalizeMemory({
    id: `${createdAt}-${Math.random().toString(16).slice(2)}`,
    createdAt,
    emotionKey,
    detectedEmotionKey: detectedEmotionKey || emotionKey,
    secondaryEmotionKey: secondaryEmotionKey || null,
    emotionConfirmed: emotionConfirmed === true,
    emotionDefinition: emotionDefinition || "confirmed",
    emotionLabel: emotionDefinition === "unlabeled" ? "未定义" : emotion.label,
    responseTitle: response.responseTitle,
    responseText: response.responseText,
    responseMode: response.responseMode,
    responseTheme: response.responseTheme,
    responseAnchor: response.responseAnchor,
    responseVariant: response.responseVariant,
    emotionImage: emotion.emotionImage,
    emotionImageTitle: emotion.imageTitle,
    reactionCode: reaction.code,
    reactionLabel: reaction.label,
    reactionAction: reaction.action,
    reactionCopy: reaction.copy,
    reactionAsset: reaction.assetPath,
    growthImpact,
    imagePrompt: createImagePrompt({ text, emotionKey }),
    referenceImage: emotion.emotionImage,
    generatedImage: null,
    imageGenerationStatus: "pending",
    persistenceStatus: "pending",
    lifeformImage: profile.lifeformImage,
    lifeformStageLabel: profile.lifeformStageLabel,
    stageLabel: profile.stageLabel,
    closeness: profile.closeness,
    stateSnapshot: {
      lifeformImage: profile.lifeformImage,
      lifeformStageLabel: profile.lifeformStageLabel,
      stageLabel: profile.stageLabel,
      closeness: profile.closeness,
      emotionKey,
      reactionCode: reaction.code,
      reactionAsset: reaction.assetPath,
      growthBefore: profile.growthProfile || null,
      growthImpact,
      detectedEmotionKey: detectedEmotionKey || emotionKey,
      secondaryEmotionKey: secondaryEmotionKey || null,
      emotionConfirmed: emotionConfirmed === true,
      emotionDefinition: emotionDefinition || "confirmed",
    },
    text,
  });
}

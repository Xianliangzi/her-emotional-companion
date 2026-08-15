"use strict";

/**
 * /v1/respond —— P0 回应接口
 *
 * 产品边界（docs/TENCENT_API_HANDOFF.md §2）：
 * - 只生成回应文本，不修改成长数值/关系阶段/永久印记（前端确定性引擎负责）
 * - responseTitle ≤ 24 中文字符，responseText ≤ 120 中文字符
 * - 不诊断、不说教、不承诺治疗效果、不制造用户未说过的事实
 * - reactionCode 只能返回枚举值
 * - 接口失败由前端本地回应兜底，云端不写半成品记忆
 */

const { chat, parseJsonLoose } = require("../providers/llm");
const { invalidRequest, contentRejected } = require("../errors");
const { REACTION_CODES } = require("../validate");

const REACTION_BY_PRIMARY = {
  calm: "calm_receive",
  tired: "tired_support",
  anxious: "anxious_stabilize",
  low: "low_stay",
  comforted: "comforted_shelter",
};

const STAGE_LABELS = {
  awakening: "初见",
  approaching: "靠近",
  recognition: "熟悉",
  resonance: "共鸣",
  symbiosis: "共生",
};

const EMOTION_LABELS = {
  calm: "平静",
  tired: "疲惫",
  anxious: "焦虑",
  low: "低落",
  comforted: "被安慰",
};

function buildSystemPrompt() {
  return [
    "你是一个私人树洞产品中的\"它\"——一个安静、克制的情绪生命体，正在倾听一个人投递的心声。",
    "",
    "规则（必须全部遵守）：",
    "1. 不诊断、不治疗、不说教、不给人格贴标签、不承诺任何效果。",
    "2. 不编造用户没有说过的事实；只基于这条心声和确认过的情绪回应。",
    "3. 语气克制、温柔、简短；像一个熟悉的陪伴者，不像客服或心理医生。",
    "4. 只输出一个 JSON 对象，不要输出任何其他文字。",
    "",
    "JSON 字段要求：",
    "- responseTitle：最多 24 个中文字符的短标题。",
    "- responseText：最多 120 个中文字符的回应正文。",
    "- reactionCode：只能是 " + REACTION_CODES.join(" / ") + " 之一，且必须与用户确认的主情绪匹配。",
    "- memoryTheme：最多 40 个字符的记忆主题（用于时间轴展示）。",
    "- memoryKeywords：3-5 个关键词，每个最多 16 个字符。",
    "- visualPrompt：一段脱敏的视觉提示词（中文或英文），描述一个抽象、安全、与情绪呼应的画面意象；",
    "  不得包含用户原文、姓名、地点、身份信息；最多 1200 个字符。",
  ].join("\n");
}

function buildUserPrompt({ text, emotion, context }) {
  const lines = [
    `用户确认的主情绪：${EMOTION_LABELS[emotion.primary] ?? emotion.primary}（${emotion.primary}）`,
  ];
  if (emotion.secondary) lines.push(`次要情绪：${EMOTION_LABELS[emotion.secondary] ?? emotion.secondary}`);
  if (emotion.detected && emotion.detected !== emotion.primary) {
    lines.push(`（系统曾识别为 ${emotion.detected}，用户做了修正或确认）`);
  }
  lines.push(`关系阶段：${STAGE_LABELS[context.relationshipStage] ?? context.relationshipStage}`);
  lines.push("", "用户的心声：", text);

  if (context.recentMemories?.length) {
    lines.push(
      "",
      "最近的记忆（仅供理解语气，不要复述内容）：",
      ...context.recentMemories.map((m) => `- ${m.theme || "未命名"}：${m.summary || ""}`),
    );
  }

  return lines.join("\n");
}

function clampChinese(text, max) {
  if (typeof text !== "string") return null;
  const trimmed = text.trim();
  return trimmed.length <= max ? trimmed : trimmed.slice(0, max);
}

function normalizeResult(raw, emotion) {
  if (!raw || typeof raw !== "object") return null;

  const reactionCode =
    typeof raw.reactionCode === "string" && REACTION_CODES.includes(raw.reactionCode)
      ? raw.reactionCode
      : REACTION_BY_PRIMARY[emotion.primary] ?? "calm_receive";

  const responseTitle = clampChinese(raw.responseTitle, 24);
  const responseText = clampChinese(raw.responseText, 120);
  const memoryTheme = clampChinese(raw.memoryTheme, 40);
  const visualPrompt = clampChinese(raw.visualPrompt, 1200);

  if (!responseTitle || !responseText || !memoryTheme) return null;

  let keywords = [];
  if (Array.isArray(raw.memoryKeywords)) {
    keywords = raw.memoryKeywords
      .filter((k) => typeof k === "string" && k.trim().length > 0)
      .map((k) => k.trim().slice(0, 16))
      .slice(0, 5);
  }
  if (keywords.length === 0) {
    return null; // 触发重试，两次都失败最终返回 CONTENT_REJECTED
  }

  return {
    responseTitle,
    responseText,
    reactionCode,
    memoryTheme,
    memoryKeywords: keywords,
    visualPrompt: visualPrompt || `${EMOTION_LABELS[emotion.primary] ?? "情绪"}的抽象意象，柔和光线，无人物文字`,
  };
}

async function handleRespond({ body, store, uid }) {
  // memoryId 归属校验：防止越权为他人记忆生成内容
  const owned = await store.memoryBelongsToUser(body.memoryId, uid);
  if (!owned) {
    throw invalidRequest("memoryId 无效。");
  }

  const system = buildSystemPrompt();
  const user = buildUserPrompt(body);

  // 第一次尝试失败（JSON 不合法或字段缺失）时重试一次
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const completion = await chat(
      [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      { temperature: 0.8, maxTokens: 700, responseFormat: { type: "json_object" } },
    );

    const parsed = parseJsonLoose(completion.content);
    const result = normalizeResult(parsed, body.emotion);

    if (result) {
      return {
        ok: true,
        result,
        usage: completion.usage,
        meta: { provider: completion.usage.provider, model: completion.usage.model },
      };
    }
    console.warn(`[respond] attempt ${attempt + 1}: invalid model output`);
  }

  throw contentRejected();
}

module.exports = { handleRespond };

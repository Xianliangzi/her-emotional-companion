"use strict";

/**
 * /v1/reviews —— P2 周期回望接口
 *
 * 可核验原则（docs/TENCENT_API_HANDOFF.md §4）：
 * - 只基于前端显式提供的记忆摘要（id/theme/summary/emotionKey）归纳
 * - 每条 observation 必须带 memoryIds 且只能引用请求中提供的 id
 * - 不引用任何不在请求中的事实，不评价、不诊断
 */

const { chat, parseJsonLoose } = require("../providers/llm");
const { contentRejected } = require("../errors");

const EMOTION_LABELS = {
  calm: "平静",
  tired: "疲惫",
  anxious: "焦虑",
  low: "低落",
  comforted: "被安慰",
};

const STAGE_LABELS = {
  awakening: "初见",
  approaching: "靠近",
  recognition: "熟悉",
  resonance: "共鸣",
  symbiosis: "共生",
};

function buildSystemPrompt() {
  return [
    "你是私人树洞产品的周期回望生成器，帮一个人回顾最近一段时间的记忆。",
    "",
    "规则（必须全部遵守）：",
    "1. 只能基于提供的记忆摘要归纳，不得引入任何未提供的事实。",
    "2. 不诊断、不评价、不给人格贴标签、不说教、不承诺效果。",
    "3. 语气克制、温柔；像一个安静的陪伴者在帮人整理，不像报告或考核。",
    "4. 每条观察必须注明它依据哪些记忆（memoryIds），只能使用提供的记忆 id。",
    "5. 只输出一个 JSON 对象，不要输出任何其他文字。",
    "",
    "JSON 字段要求：",
    "- title：最多 32 个中文字符的回望标题。",
    "- opening：最多 100 个中文字符的开场。",
    "- observations：1-5 条，每条 text 最多 160 个中文字符，memoryIds 为其依据的记忆 id 数组（1-8 个）。",
    "- closing：最多 100 个中文字符的收尾。",
  ].join("\n");
}

function buildUserPrompt({ period, memories, growth }) {
  const periodLabel = period.type === "seven_days" ? "近七天" : "近一个月";
  const lines = [
    `回望周期：${periodLabel}（${period.start} 至 ${period.end}）`,
    `当前关系阶段：${STAGE_LABELS[growth.relationshipStage] ?? growth.relationshipStage}`,
    "",
    "记忆列表（id | 日期 | 情绪 | 主题 | 摘要）：",
    ...memories.map(
      (m) =>
        `- ${m.id} | ${m.createdAt} | ${EMOTION_LABELS[m.emotionKey] ?? m.emotionKey} | ${m.theme || "未命名"} | ${m.summary}`,
    ),
  ];
  return lines.join("\n");
}

function clampChinese(text, max) {
  if (typeof text !== "string") return null;
  const trimmed = text.trim();
  return trimmed.length <= max ? trimmed : trimmed.slice(0, max);
}

function normalizeResult(raw, providedIds) {
  if (!raw || typeof raw !== "object") return null;

  const title = clampChinese(raw.title, 32);
  const opening = clampChinese(raw.opening, 100);
  const closing = clampChinese(raw.closing, 100);
  if (!title || !opening || !closing) return null;

  if (!Array.isArray(raw.observations)) return null;

  const observations = [];
  for (const obs of raw.observations.slice(0, 5)) {
    const text = clampChinese(obs?.text, 160);
    let ids = Array.isArray(obs?.memoryIds)
      ? obs.memoryIds.filter((id) => typeof id === "string" && providedIds.has(id)).slice(0, 8)
      : [];
    if (!text || ids.length === 0) continue; // 无依据的观察直接丢弃，不留不可核验内容
    observations.push({ text, memoryIds: ids });
  }

  if (observations.length === 0) return null;

  return { title, opening, observations, closing };
}

async function handleReviews({ body, store, uid }) {
  const system = buildSystemPrompt();
  const user = buildUserPrompt(body);
  const providedIds = new Set(body.memories.map((m) => m.id));

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const completion = await chat(
      [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      { temperature: 0.7, maxTokens: 900, responseFormat: { type: "json_object" } },
    );

    const parsed = parseJsonLoose(completion.content);
    const result = normalizeResult(parsed, providedIds);

    if (result) {
      return {
        ok: true,
        result,
        usage: completion.usage,
        meta: { provider: completion.usage.provider, model: completion.usage.model },
      };
    }
    console.warn(`[reviews] attempt ${attempt + 1}: invalid model output`);
  }

  throw contentRejected();
}

module.exports = { handleReviews };

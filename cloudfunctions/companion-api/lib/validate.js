"use strict";

/**
 * 请求校验：严格按 docs/openapi.yaml 手写实现。
 * additionalProperties: false —— 未知字段一律拒绝。
 */

const { invalidRequest } = require("./errors");

const EMOTION_KEYS = ["calm", "tired", "anxious", "low", "comforted"];
const REACTION_CODES = ["calm_receive", "tired_support", "anxious_stabilize", "low_stay", "comforted_shelter"];
const STAGES = ["awakening", "approaching", "recognition", "resonance", "symbiosis"];

const MAX_BODY_BYTES = 32 * 1024; // JSON 请求最大 32 KB

function assertObject(value, field) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw invalidRequest(`${field} 必须是对象。`);
  }
  return value;
}

function assertNoExtraFields(obj, allowed, field) {
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) {
      throw invalidRequest(`${field} 包含未知字段：${key}。`);
    }
  }
}

function assertString(value, field, { min = 0, max = Infinity } = {}) {
  if (typeof value !== "string" || value.length < min || value.length > max) {
    throw invalidRequest(`${field} 必须是 ${min}-${max} 字符的字符串。`);
  }
  return value;
}

function assertEnum(value, allowed, field) {
  if (!allowed.includes(value)) {
    throw invalidRequest(`${field} 取值无效。`);
  }
  return value;
}

function assertArray(value, field, { min = 0, max = Infinity } = {}) {
  if (!Array.isArray(value) || value.length < min || value.length > max) {
    throw invalidRequest(`${field} 必须是 ${min}-${max} 个元素的数组。`);
  }
  return value;
}

function assertRequestId(value) {
  if (typeof value !== "string" || value.length < 8 || value.length > 100) {
    return null; // 缺失或非法时服务端自行生成，不报错
  }
  return value;
}

// ---------- RespondRequest ----------

function validateEmotion(emotion) {
  assertObject(emotion, "emotion");
  assertNoExtraFields(emotion, ["primary", "secondary", "detected", "definition"], "emotion");
  assertEnum(emotion.primary, EMOTION_KEYS, "emotion.primary");
  if (emotion.secondary !== null && emotion.secondary !== undefined) {
    assertEnum(emotion.secondary, [...EMOTION_KEYS], "emotion.secondary");
  }
  if (emotion.detected !== null && emotion.detected !== undefined) {
    assertEnum(emotion.detected, [...EMOTION_KEYS], "emotion.detected");
  }
  assertEnum(emotion.definition, ["confirmed", "corrected", "unlabeled"], "emotion.definition");
}

function validateContext(context) {
  assertObject(context, "context");
  assertNoExtraFields(context, ["relationshipStage", "recentMemories"], "context");
  assertEnum(context.relationshipStage, STAGES, "context.relationshipStage");
  assertArray(context.recentMemories, "context.recentMemories", { max: 8 });

  for (const memory of context.recentMemories) {
    assertObject(memory, "context.recentMemories[]");
    assertNoExtraFields(memory, ["id", "createdAt", "theme", "summary"], "context.recentMemories[]");
    assertString(memory.id, "context.recentMemories[].id", { min: 1, max: 160 });
    assertString(memory.createdAt, "context.recentMemories[].createdAt", { min: 1 });
    assertString(memory.theme, "context.recentMemories[].theme", { max: 40 });
    assertString(memory.summary, "context.recentMemories[].summary", { max: 160 });
  }
}

function validateRespondRequest(body) {
  assertObject(body, "body");
  assertNoExtraFields(body, ["memoryId", "text", "emotion", "context"], "body");
  assertString(body.memoryId, "memoryId", { min: 1, max: 160 });
  assertString(body.text, "text", { min: 1, max: 2000 }); // 心声正文最大 2000 字符
  validateEmotion(body.emotion);
  validateContext(body.context);
  return body;
}

// ---------- ImageRequest ----------

function validateImageRequest(body) {
  assertObject(body, "body");
  assertNoExtraFields(body, ["memoryId", "visualPrompt", "emotionKey", "styleReference"], "body");
  assertString(body.memoryId, "memoryId", { min: 1, max: 160 });
  assertString(body.visualPrompt, "visualPrompt", { min: 1, max: 1200 });
  assertEnum(body.emotionKey, EMOTION_KEYS, "emotionKey");
  if (body.styleReference !== null && body.styleReference !== undefined) {
    assertString(body.styleReference, "styleReference", { max: 500 });
  }
  return body;
}

// ---------- ReviewRequest ----------

function validateReviewRequest(body) {
  assertObject(body, "body");
  assertNoExtraFields(body, ["period", "memories", "growth"], "body");
  assertObject(body.period, "period");
  assertNoExtraFields(body.period, ["type", "start", "end"], "period");
  assertEnum(body.period.type, ["seven_days", "month"], "period.type");
  assertString(body.period.start, "period.start", { min: 10, max: 10 });
  assertString(body.period.end, "period.end", { min: 10, max: 10 });

  assertArray(body.memories, "memories", { min: 1, max: 100 });
  for (const memory of body.memories) {
    assertObject(memory, "memories[]");
    assertNoExtraFields(memory, ["id", "createdAt", "emotionKey", "theme", "summary", "important"], "memories[]");
    assertString(memory.id, "memories[].id", { min: 1, max: 160 });
    assertString(memory.createdAt, "memories[].createdAt", { min: 1 });
    assertEnum(memory.emotionKey, EMOTION_KEYS, "memories[].emotionKey");
    if (memory.theme !== null && memory.theme !== undefined) {
      assertString(memory.theme, "memories[].theme", { max: 40 });
    }
    assertString(memory.summary, "memories[].summary", { min: 1, max: 240 });
    if (memory.important !== undefined && typeof memory.important !== "boolean") {
      throw invalidRequest("memories[].important 必须是布尔值。");
    }
  }

  assertObject(body.growth, "growth");
  if (!("relationshipStage" in body.growth)) {
    throw invalidRequest("growth.relationshipStage 必填。");
  }
  assertEnum(body.growth.relationshipStage, STAGES, "growth.relationshipStage");
  return body;
}

module.exports = {
  MAX_BODY_BYTES,
  EMOTION_KEYS,
  REACTION_CODES,
  assertRequestId,
  validateRespondRequest,
  validateImageRequest,
  validateReviewRequest,
};

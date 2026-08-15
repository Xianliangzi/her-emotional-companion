"use strict";

/**
 * 对话模型适配层（OpenAI 兼容 chat/completions 协议）。
 * 密钥全部来自云函数环境变量，禁止进入前端仓库：
 *   HER_LLM_BASE_URL    例：https://api.hunyuan.cloud.tencent.com/v1
 *   HER_LLM_API_KEY     服务端密钥
 *   HER_LLM_MODEL       例：hunyuan-turbos-latest
 *   HER_LLM_TIMEOUT_MS  默认 20000
 * 若供应商支持「不用于训练/零保留」，部署时必须开启并记录配置。
 */

const { modelTimeout, providerError, internalError } = require("../errors");

const TIMEOUT_MS = Number(process.env.HER_LLM_TIMEOUT_MS) || 20000;

function assertConfigured() {
  if (!process.env.HER_LLM_BASE_URL || !process.env.HER_LLM_API_KEY || !process.env.HER_LLM_MODEL) {
    throw internalError();
  }
}

/**
 * 发送 chat 请求，返回 { content, usage, model }。
 * messages: [{ role, content }]
 */
async function chat(messages, { temperature = 0.8, maxTokens = 600, responseFormat = null } = {}) {
  assertConfigured();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const body = {
      model: process.env.HER_LLM_MODEL,
      messages,
      temperature,
      max_tokens: maxTokens,
    };
    if (responseFormat) body.response_format = responseFormat;

    const response = await fetch(`${process.env.HER_LLM_BASE_URL.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.HER_LLM_API_KEY}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok) {
      console.warn("[llm] provider status:", response.status);
      throw providerError();
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || content.length === 0) {
      throw providerError();
    }

    return {
      content,
      model: data?.model ?? process.env.HER_LLM_MODEL,
      usage: {
        provider: "llm",
        model: data?.model ?? process.env.HER_LLM_MODEL,
        inputTokens: data?.usage?.prompt_tokens ?? null,
        outputTokens: data?.usage?.completion_tokens ?? null,
      },
    };
  } catch (error) {
    if (error?.name === "AbortError") throw modelTimeout();
    if (error?.code === "MODEL_TIMEOUT" || error?.code === "PROVIDER_ERROR") throw error;
    console.warn("[llm] error:", error?.message);
    throw providerError();
  } finally {
    clearTimeout(timer);
  }
}

/** 从模型输出中提取 JSON（容忍 ```json 包裹和前后杂文） */
function parseJsonLoose(text) {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}

module.exports = { chat, parseJsonLoose };

import { auth } from "../lib/cloudbaseClient.js";

const API_BASE = String(import.meta.env.VITE_HER_API_BASE_URL || "/api").replace(/\/$/, "");
const DEFAULT_TIMEOUT = 12000;

export class CompanionApiError extends Error {
  constructor(message, { code = "UNKNOWN_ERROR", status = 0, requestId = null, retryable = false } = {}) {
    super(message);
    this.name = "CompanionApiError";
    this.code = code;
    this.status = status;
    this.requestId = requestId;
    this.retryable = retryable;
  }
}

function requestId() {
  return globalThis.crypto?.randomUUID?.() || `web-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

async function post(path, body, { timeout = DEFAULT_TIMEOUT, signal } = {}) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeout);
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort, { once: true });
  const id = requestId();

  try {
    const headers = { "Content-Type": "application/json", "X-Request-Id": id };
    if (auth) {
      try {
        const { accessToken } = await auth.getAccessToken();
        if (accessToken) headers["Authorization"] = `Bearer ${accessToken}`;
      } catch {
        // 未登录或 token 过期，云函数会返回 401
      }
    }
    const response = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      credentials: "include",
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.ok === false) {
      throw new CompanionApiError(data.error?.message || "服务暂时没有回应。", {
        code: data.error?.code || `HTTP_${response.status}`,
        status: response.status,
        requestId: data.requestId || response.headers.get("X-Request-Id") || id,
        retryable: data.error?.retryable === true || response.status >= 500,
      });
    }
    return data;
  } catch (error) {
    if (error instanceof CompanionApiError) throw error;
    throw new CompanionApiError(error?.name === "AbortError" ? "请求超时。" : "网络连接失败。", {
      code: error?.name === "AbortError" ? "TIMEOUT" : "NETWORK_ERROR",
      requestId: id,
      retryable: true,
    });
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}

export function requestCompanionResponse({ memoryId, text, emotion, context }, options) {
  return post("/v1/respond", { memoryId, text, emotion, context }, options);
}

export function requestPeriodReview({ period, memories, growth }, options) {
  return post("/v1/reviews", { period, memories, growth }, options);
}

export function requestMemoryImage({ memoryId, visualPrompt, emotionKey, styleReference }, options) {
  return post("/v1/memory-images", { memoryId, visualPrompt, emotionKey, styleReference }, {
    timeout: 65000,
    ...options,
  });
}

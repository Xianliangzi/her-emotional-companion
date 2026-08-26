import { auth } from "../lib/cloudbaseClient.js";

const API_BASE = String(import.meta.env.VITE_HER_API_BASE_URL || "/api").replace(/\/$/, "");
const DEFAULT_TIMEOUT = 12000;

export class CompanionApiError extends Error {
  constructor(message, { code = "UNKNOWN_ERROR", status = 0, requestId = null, retryable = false, details = null } = {}) {
    super(message);
    this.name = "CompanionApiError";
    this.code = code;
    this.status = status;
    this.requestId = requestId;
    this.retryable = retryable;
    this.details = details;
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
        console.log("[her:api] 请求", path, "token:", accessToken ? "已携带" : "为空");
      } catch (authErr) {
        console.warn("[her:api] 获取 token 失败:", authErr?.message);
      }
      // 方案 2 兜底：显式把 uid 传给服务端，作为 userInfo 注入不生效时的备选身份源
      try {
        // 浏览器平台 storage 是异步的，auth.currentUser 同步 getter 会返回 null，
        // 必须用异步的 getCurrentUser()
        const currentUser =
          (typeof auth.getCurrentUser === "function" ? await auth.getCurrentUser() : null) ||
          auth.currentUser;
        if (currentUser) {
          const uid = currentUser.uid || currentUser.id || currentUser._id;
          if (uid) {
            headers["X-Cloudbase-Uid"] = String(uid);
            console.log("[her:api] 携带 X-Cloudbase-Uid:", String(uid));
          }
        }
      } catch (uidErr) {
        console.warn("[her:api] 获取 currentUser 失败:", uidErr?.message);
      }
    }
    const url = `${API_BASE}${path}`;
    console.log("[her:api] POST", url, "body keys:", Object.keys(body));
    const response = await fetch(url, {
      method: "POST",
      credentials: "omit",
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await response.json().catch(() => ({}));
    console.log("[her:api] 响应", response.status, "ok:", data.ok, "code:", data.error?.code, "requestId:", id);
    if (!response.ok || data.ok === false) {
      throw new CompanionApiError(data.error?.message || "服务暂时没有回应。", {
        code: data.error?.code || `HTTP_${response.status}`,
        status: response.status,
        requestId: data.requestId || response.headers.get("X-Request-Id") || id,
        retryable: data.error?.retryable === true || response.status >= 500,
        details: data.error?.details || null,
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

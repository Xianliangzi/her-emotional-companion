"use strict";

/**
 * her. companion-api —— CloudBase 云函数入口
 *
 * 路由（docs/openapi.yaml）：
 *   POST /v1/respond        情绪回应（P0）
 *   POST /v1/memory-images  记忆图片（P1）
 *   POST /v1/reviews        周期回望（P2）
 *
 * 通用流程：鉴权（云接入登录态）→ 请求体校验 → 限流 → 幂等重放 → 业务 → 运营日志
 */

const tcb = require("@cloudbase/node-sdk");

const { extractUid } = require("./lib/auth");
const { httpStatusOf, toErrorBody, unauthorized, invalidRequest } = require("./lib/errors");
const { Store } = require("./lib/store");
const { MAX_BODY_BYTES, assertRequestId, validateRespondRequest, validateImageRequest, validateReviewRequest } = require("./lib/validate");
const { handleRespond } = require("./lib/routes/respond");
const { handleMemoryImages } = require("./lib/routes/memoryImages");
const { handleReviews } = require("./lib/routes/reviews");

// 注意：DYNAMIC_CURRENT_ENV 是 wx-server-sdk 的常量，@cloudbase/node-sdk 里不存在，
// 传 undefined 会导致 init 回退到账号默认环境（连到别的环境的数据库）。
// node-sdk 正确写法是 SYMBOL_CURRENT_ENV（v3+ 也支持不传 env 自动取当前环境）。
const app = tcb.init({ env: tcb.SYMBOL_CURRENT_ENV });
const db = app.database();
const storage = app;

const ROUTES = {
  "/v1/respond": {
    validate: validateRespondRequest,
    handle: handleRespond,
    provider: "llm",
  },
  "/v1/memory-images": {
    validate: validateImageRequest,
    handle: handleMemoryImages,
    provider: "jimeng",
  },
  "/v1/reviews": {
    validate: validateReviewRequest,
    handle: handleReviews,
    provider: "llm",
  },
};

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": process.env.CORS_ALLOW_ORIGIN || "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Request-Id, Authorization",
  "Access-Control-Max-Age": "600",
};

function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS },
    body: JSON.stringify(body),
  };
}

function generateRequestId() {
  return `srv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

exports.main = async function main(event) {
  if (event?.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: CORS_HEADERS, body: "" };
  }

  const requestId =
    assertRequestId(event?.headers?.["x-request-id"] || event?.headers?.["X-Request-Id"]) ||
    generateRequestId();

  const path = (event?.path || "").replace(/\.$/, "").replace(/\/+$/, "") || "/";
  const route = ROUTES[path];

  if (!route || event?.httpMethod !== "POST") {
    return jsonResponse(404, {
      ok: false,
      requestId,
      error: { code: "INVALID_REQUEST", message: "接口不存在。", retryable: false },
    });
  }

  const uid = extractUid(event);

  // 方案1验证日志：确认云接入是否注入 userInfo，以及最终提取到的 uid
  console.log(
    "[auth-diag]",
    JSON.stringify({
      hasUserInfo: !!event?.userInfo,
      userInfo: event?.userInfo ?? null,
      requestContextUserId: event?.requestContext?.userId ?? null,
      hasAuthHeader: Boolean(
        event?.headers?.["authorization"] || event?.headers?.["Authorization"],
      ),
      extractedUid: uid ?? null,
    }),
  );

  if (!uid) {
    return jsonResponse(httpStatusOf(unauthorized()), toErrorBody(unauthorized(), requestId));
  }

  const store = new Store(db);
  const startedAt = Date.now();

  try {
    // ---- 请求体大小与 JSON 校验 ----
    const rawBody = typeof event?.body === "string" ? event.body : JSON.stringify(event?.body ?? {});
    if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
      throw invalidRequest("请求体过大。");
    }
    let body;
    try {
      body = JSON.parse(rawBody);
    } catch {
      throw invalidRequest("请求体必须是合法 JSON。");
    }

    body = route.validate(body);

    // ---- 限流 ----
    await store.checkRateLimit(path, uid);

    // ---- 幂等重放（10 分钟内同 X-Request-Id 直接返回快照，不重复计费） ----
    const replay = await store.findIdempotentReplay(path, requestId, uid);
    if (replay) {
      return jsonResponse(200, { ...replay, requestId, replayed: true });
    }

    // ---- 业务处理 ----
    const result = await route.handle({ body, store, uid, storage });

    const response = {
      ok: true,
      requestId,
      result: result.result,
      usage: result.usage || null,
      ...(result.meta ? { meta: result.meta } : {}),
    };

    await store.logRequest({
      requestId,
      uid,
      route: path,
      provider: route.provider,
      model: result?.usage?.model ?? null,
      latencyMs: Date.now() - startedAt,
      status: "success",
      responseSnapshot: response,
    });

    return jsonResponse(200, response);
  } catch (error) {
    const apiError =
      error?.code && error?.name === "ApiError"
        ? error
        : (() => {
            console.error("[companion-api] unhandled:", error);
            const err = require("./lib/errors").internalError();
            err.details = {
              unhandledMessage: error?.message || String(error),
              unhandledStack: String(error?.stack || "").slice(0, 400),
            };
            return err;
          })();

    await store
      .logRequest({
        requestId,
        uid,
        route: path,
        provider: route.provider,
        model: null,
        latencyMs: Date.now() - startedAt,
        status: "error",
        errorCode: apiError.code,
      })
      .catch(() => {});

    return jsonResponse(httpStatusOf(apiError), toErrorBody(apiError, requestId));
  }
};

"use strict";

/**
 * 运营存储层：ai_requests 集合（仅元数据，不含用户正文）。
 * - 限流：respond 20 次/小时、memory-images 10 次/日、reviews 12 次/日（可用环境变量覆盖）
 * - 幂等：同一 X-Request-Id 10 分钟内重放直接返回已存储结果，不重复计费
 * - 日志：只保存 requestId、uid 哈希、接口、耗时、模型、状态、错误码
 */

const crypto = require("node:crypto");
const { internalError, rateLimited } = require("./errors");

const IDEMPOTENCY_WINDOW_MS = 10 * 60 * 1000; // 幂等 10 分钟

const RATE_LIMITS = {
  // route: [窗口毫秒, 默认次数] —— 键须与 index.js 归一化后的 path 一致（带前导 /）
  "/v1/respond": [60 * 60 * 1000, Number(process.env.RATE_LIMIT_RESPEND_PER_HOUR) || 20],
  "/v1/memory-images": [24 * 60 * 60 * 1000, Number(process.env.RATE_LIMIT_IMAGES_PER_DAY) || 10],
  "/v1/reviews": [24 * 60 * 60 * 1000, Number(process.env.RATE_LIMIT_REVIEWS_PER_DAY) || 12],
};

function hashUid(uid) {
  return crypto.createHash("sha256").update(String(uid)).digest("hex").slice(0, 16);
}

class Store {
  constructor(db) {
    this.db = db;
    this.collection = db.collection("ai_requests");
  }

  /** 限流检查：超限抛 RATE_LIMITED */
  async checkRateLimit(route, uid) {
    const [windowMs, limit] = RATE_LIMITS[route] ?? [60 * 60 * 1000, 20];
    const since = Date.now() - windowMs;
    try {
      const result = await this.collection
        .where({ route, user_id_hash: hashUid(uid), created_at: this.db.command.gt(since) })
        .count();
      if ((result?.total ?? 0) >= limit) {
        throw rateLimited(Math.ceil(windowMs / 1000));
      }
    } catch (error) {
      if (error?.code === "RATE_LIMITED") throw error;
      // 限流组件故障时放行并记录，不阻断主流程
      console.warn("[ratelimit] check failed:", error?.message);
    }
  }

  /** 幂等查询：命中返回已存储的响应快照 */
  async findIdempotentReplay(route, requestId, uid) {
    try {
      const result = await this.collection
        .where({
          route,
          request_id: requestId,
          user_id_hash: hashUid(uid),
          created_at: this.db.command.gt(Date.now() - IDEMPOTENCY_WINDOW_MS),
        })
        .limit(1)
        .get();
      const doc = result?.data?.[0];
      return doc?.response_snapshot ?? null;
    } catch (error) {
      console.warn("[idempotency] lookup failed:", error?.message);
      return null;
    }
  }

  /** 写入运营日志；responseSnapshot 存在时一并保存用于幂等重放 */
  async logRequest({ requestId, uid, route, provider, model, latencyMs, status, errorCode, responseSnapshot }) {
    try {
      await this.collection.add({
        request_id: requestId,
        user_id_hash: hashUid(uid),
        route,
        provider: provider ?? null,
        model: model ?? null,
        latency_ms: latencyMs ?? null,
        status,
        error_code: errorCode ?? null,
        response_snapshot: responseSnapshot ?? null,
        created_at: Date.now(),
      });
    } catch (error) {
      console.warn("[audit] write failed:", error?.message);
    }
  }

  /** 校验 memoryId 归属当前登录用户（memories 集合，user_id 隔离） */
  async memoryBelongsToUser(memoryId, uid) {
    try {
      const result = await this.db
        .collection("memories")
        .where({ id: memoryId, user_id: uid })
        .limit(1)
        .count();
      return (result?.total ?? 0) > 0;
    } catch (error) {
      console.warn("[memory-check] failed:", error?.message);
      throw internalError();
    }
  }
}

module.exports = { Store, hashUid };

"use strict";

/**
 * 从 CloudBase 云函数 HTTP 事件中提取登录用户 uid。
 *
 * 前提（部署方配置，见 docs/CLOUDBASE_DEPLOY.md）：
 * 云接入（HTTP 访问服务）开启「登录鉴权」后，CloudBase 会把终端用户身份
 * 注入到云函数事件的 userInfo 字段（uid / openId / unionId）。
 *
 * 安全原则：禁止信任请求体中的用户 ID；取不到登录身份一律按未登录处理。
 */

function extractUid(event = {}) {
  const candidates = [
    event?.userInfo?.uid,
    event?.userInfo?.openId,
    event?.userInfo?.customUserId ? undefined : undefined, // customUserId 不作为 uid 使用
    event?.requestContext?.userId,
    event?.headers?.["x-cloudbase-uid"],
    event?.headers?.["X-Cloudbase-Uid"],
  ];

  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.length > 0 && candidate !== "anonymous") {
      return candidate;
    }
  }

  return null;
}

module.exports = { extractUid };

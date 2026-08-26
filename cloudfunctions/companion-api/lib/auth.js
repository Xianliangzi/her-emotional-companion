"use strict";

/**
 * 从 CloudBase 云函数 HTTP 事件中提取登录用户 uid。
 *
 * 主路径：云接入（HTTP 访问服务）开启「登录鉴权」后，CloudBase 会把终端
 * 用户身份注入到云函数事件的 userInfo 字段（uid / openId / unionId）。
 *
 * Fallback：如果 userInfo 未注入（鉴权配置或 SDK 版本差异），从 Authorization
 * Bearer token（JWT）中解码 sub 字段作为 uid。CloudBase access token 由
 * 平台签发，在云函数可信环境中解码其 payload 是安全的。
 *
 * 安全原则：禁止信任请求体中的用户 ID；取不到登录身份一律按未登录处理。
 */

function decodeJwtPayload(token) {
  try {
    const parts = token.split(".");
    if (parts.length < 2) return null;
    const payload = Buffer.from(parts[1], "base64").toString("utf8");
    return JSON.parse(payload);
  } catch {
    return null;
  }
}

function extractUidFromToken(event = {}) {
  const authHeader =
    event?.headers?.["authorization"] ||
    event?.headers?.["Authorization"] ||
    event?.headers?.["Authorization"] ||
    "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  if (!token) return null;

  const payload = decodeJwtPayload(token);
  if (!payload) return null;

  const sub = payload.sub || payload.uid || payload.user_id;
  if (typeof sub === "string" && sub.length > 0 && sub !== "anonymous" && sub !== "anon") {
    return sub;
  }
  return null;
}

function extractUid(event = {}) {
  // 主路径：CloudBase 云接入注入的 userInfo
  const candidates = [
    event?.userInfo?.uid,
    event?.userInfo?.openId,
    event?.requestContext?.userId,
    event?.headers?.["x-cloudbase-uid"],
    event?.headers?.["X-Cloudbase-Uid"],
  ];

  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.length > 0 && candidate !== "anonymous") {
      return candidate;
    }
  }

  // Fallback：从 Authorization Bearer JWT 解码 sub
  const tokenUid = extractUidFromToken(event);
  if (tokenUid) {
    console.log("[auth] userInfo 未注入，从 JWT sub 提取 uid:", tokenUid);
    return tokenUid;
  }

  console.warn("[auth] 无法提取 uid: userInfo=", JSON.stringify(event?.userInfo), "headers keys=", Object.keys(event?.headers || {}));
  return null;
}

module.exports = { extractUid };

"use strict";

/**
 * /v1/memory-images —— P1 记忆图片接口
 *
 * 安全边界（docs/TENCENT_API_HANDOFF.md §3）：
 * - 只接收 visualPrompt（已脱敏），绝不接收原始心声文本
 * - memoryId 归属校验，防止越权
 * - 图片下载后转存 CloudBase 存储 users/{uid}/memories/{memoryId}/{taskId}.{ext}
 * - 供应商临时 URL 不直接返回给前端（避免原始心声/第三方追踪）
 */

const { generateImage } = require("../providers/jimeng");
const { invalidRequest, providerError, storageError } = require("../errors");

const EXT_BY_MIME = {
  "image/webp": "webp",
  "image/png": "png",
  "image/jpeg": "jpg",
};

async function fetchImageBinary(image) {
  if (image.kind === "base64") {
    return { buffer: Buffer.from(image.value, "base64"), contentType: "image/png" };
  }
  const response = await fetch(image.value);
  if (!response.ok) {
    console.warn("[image] download failed:", response.status);
    throw providerError();
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  const contentType = (response.headers.get("content-type") || "").split(";")[0].trim();
  return { buffer, contentType: EXT_BY_MIME[contentType] ? contentType : "image/png" };
}

const DEFAULT_STYLE_PREFIX =
  "Abstract emotional memory image. Soft organic forms, pale restrained palette, low contrast, flowing light, negative space, quiet intimate atmosphere. No people, no text, no readable symbols, no logo.";

/**
 * 拼接固定风格前缀 + 前端传入的 visualPrompt（已脱敏的场景描述）。
 * 风格前缀从环境变量 JIMENG_STYLE_PREFIX 读取，默认值保证即使未配置也风格统一。
 * 前端 memoryEngine.createImagePrompt 也会拼一段风格描述，这里作为服务端第二层保障。
 */
function buildFullPrompt(visualPrompt) {
  const prefix = (process.env.JIMENG_STYLE_PREFIX || DEFAULT_STYLE_PREFIX).trim();
  return `${prefix} ${visualPrompt}`;
}

async function handleMemoryImages({ body, store, uid, storage }) {
  // 方案 2 生效：前端在 X-Cloudbase-Uid header 传 currentUser.uid，
  // auth.js 的 extractUid 已会优先读 event.userInfo.uid，再回退到该 header。
  // 所以这里 uid 一定是当前登录用户的真实标识，可以做严格归属校验。
  if (typeof body.memoryId !== "string" || body.memoryId.length === 0 || body.memoryId.length > 160) {
    throw invalidRequest("memoryId 必须是 1-160 字符的字符串。");
  }
  if (!uid) {
    throw invalidRequest("未识别到当前登录用户。");
  }
  const owned = await store.memoryBelongsToUser(body.memoryId, uid);
  if (!owned) {
    // 诊断：返回失败时携带实际收到的值，便于排查 uid 失配问题
    const err = invalidRequest("memoryId 无效或不属于当前用户。");
    err.details = {
      receivedMemoryId: body.memoryId,
      receivedUid: uid,
      hint: "前端 saveUserMemory 写入的 user_id 与云函数收到的 uid 不一致；或文档尚未落库。",
    };
    throw err;
  }
  const fullPrompt = buildFullPrompt(body.visualPrompt);
  const { taskId, image } = await generateImage({ visualPrompt: fullPrompt });
  const { buffer, contentType } = await fetchImageBinary(image);

  const cloudPath = `users/${uid}/memories/${body.memoryId}/${taskId}.${EXT_BY_MIME[contentType]}`;

  let uploadResult;
  try {
    uploadResult = await storage.uploadFile({ cloudPath, fileContent: buffer });
  } catch (error) {
    console.warn("[image] upload failed:", error?.message);
    throw storageError();
  }

  let imageUrl = null;
  try {
    const urls = await storage.getTempFileURL({ fileList: [uploadResult.fileID] });
    const first = urls?.fileList?.[0];
    // node-sdk v3 返回字段为 download_url（v2 为 tempFileUrl），逐级兼容
    imageUrl = first?.download_url || first?.tempFileUrl || first?.url || null;
    if (!imageUrl) {
      console.warn("[image] temp url empty:", JSON.stringify(urls).slice(0, 300));
    }
  } catch (error) {
    console.warn("[image] temp url failed:", error?.message);
  }

  return {
    ok: true,
    result: {
      status: "ready",
      taskId,
      imageUrl,
      width: null,
      height: null,
    },
    usage: { provider: "jimeng", model: "jimeng_t2i_v40", inputTokens: null, outputTokens: null },
    meta: { fileID: uploadResult.fileID },
  };
}

module.exports = { handleMemoryImages };

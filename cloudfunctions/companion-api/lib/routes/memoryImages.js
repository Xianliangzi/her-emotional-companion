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

async function handleMemoryImages({ body, store, uid, storage }) {
  const owned = await store.memoryBelongsToUser(body.memoryId, uid);
  if (!owned) {
    throw invalidRequest("memoryId 无效。");
  }

  const { taskId, image } = await generateImage({ visualPrompt: body.visualPrompt });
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
    imageUrl = urls?.fileList?.[0]?.tempFileUrl || null;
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
    usage: { provider: "jimeng", model: "t2i_v40_jimeng", inputTokens: null, outputTokens: null },
    meta: { fileID: uploadResult.fileID },
  };
}

module.exports = { handleMemoryImages };

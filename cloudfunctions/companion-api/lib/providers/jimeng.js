"use strict";

/**
 * 即梦（火山引擎 Visual API）适配层，从本地 server/jimengClient.js 移植。
 * 密钥全部来自云函数环境变量，禁止进入前端仓库：
 *   JIMENG_ACCESS_KEY_ID       火山引擎 AK
 *   JIMENG_SECRET_ACCESS_KEY   火山引擎 SK
 *   JIMENG_ENDPOINT            默认 https://visual.volcengineapi.com
 *   JIMENG_REGION              默认 cn-north-1
 *   JIMENG_SERVICE             默认 cv
 *   JIMENG_SUBMIT_ACTION       默认 JimengT2IV40SubmitTask
 *   JIMENG_RESULT_ACTION       默认 JimengT2IV40GetResult
 *   JIMENG_REQ_KEY             默认 t2i_v40_jimeng
 *   JIMENG_POLL_INTERVAL_MS    默认 1500
 *   JIMENG_POLL_ATTEMPTS       默认 20（配合云函数超时配置）
 */

const crypto = require("node:crypto");
const { modelTimeout, providerError, internalError } = require("../errors");

const sha256 = (v) => crypto.createHash("sha256").update(v).digest("hex");
const hmac = (key, v) => crypto.createHmac("sha256", key).update(v).digest();

function getConfig() {
  return {
    accessKeyId: process.env.JIMENG_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.JIMENG_SECRET_ACCESS_KEY || "",
    endpoint: process.env.JIMENG_ENDPOINT || "https://visual.volcengineapi.com",
    region: process.env.JIMENG_REGION || "cn-north-1",
    service: process.env.JIMENG_SERVICE || "cv",
    submitAction: process.env.JIMENG_SUBMIT_ACTION || "JimengT2IV40SubmitTask",
    resultAction: process.env.JIMENG_RESULT_ACTION || "JimengT2IV40GetResult",
    version: process.env.JIMENG_VERSION || "2024-06-06",
    reqKey: process.env.JIMENG_REQ_KEY || "t2i_v40_jimeng",
    pollIntervalMs: Number(process.env.JIMENG_POLL_INTERVAL_MS) || 1500,
    pollAttempts: Number(process.env.JIMENG_POLL_ATTEMPTS) || 20,
  };
}

function assertConfigured() {
  const config = getConfig();
  if (!config.accessKeyId || !config.secretAccessKey) {
    throw internalError(); // 密钥未配置属于部署错误，不暴露细节
  }
  return config;
}

async function signedRequest({ action, body, config }) {
  const endpoint = new URL(config.endpoint);
  const payload = JSON.stringify(body);
  const payloadHash = sha256(payload);
  const xDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, "");
  const shortDate = xDate.slice(0, 8);
  const query = new URLSearchParams({ Action: action, Version: config.version }).toString();
  const canonicalHeaders = [
    "content-type:application/json",
    `host:${endpoint.host}`,
    `x-content-sha256:${payloadHash}`,
    `x-date:${xDate}`,
  ].join("\n");
  const signedHeaders = "content-type;host;x-content-sha256;x-date";
  const canonicalRequest = ["POST", endpoint.pathname || "/", query, `${canonicalHeaders}\n`, signedHeaders, payloadHash].join("\n");
  const credentialScope = `${shortDate}/${config.region}/${config.service}/request`;
  const stringToSign = ["HMAC-SHA256", xDate, credentialScope, sha256(canonicalRequest)].join("\n");
  const dateKey = hmac(config.secretAccessKey, shortDate);
  const regionKey = hmac(dateKey, config.region);
  const serviceKey = hmac(regionKey, config.service);
  const signingKey = hmac(serviceKey, "request");
  const signature = crypto.createHmac("sha256", signingKey).update(stringToSign).digest("hex");
  const authorization = [
    `HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}`,
    `SignedHeaders=${signedHeaders}`,
    `Signature=${signature}`,
  ].join(", ");

  const response = await fetch(`${config.endpoint}?${query}`, {
    method: "POST",
    headers: {
      Authorization: authorization,
      "Content-Type": "application/json",
      Host: endpoint.host,
      "X-Content-Sha256": payloadHash,
      "X-Date": xDate,
    },
    body: payload,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || data?.ResponseMetadata?.Error) {
    console.warn("[jimeng] provider error:", data?.ResponseMetadata?.Error?.Code || response.status);
    throw providerError();
  }
  return data;
}

const extractTaskId = (d) => d?.task_id || d?.taskId || d?.Result?.task_id || null;
const extractStatus = (d) =>
  String(d?.status || d?.Status || d?.Result?.status || d?.data?.status || "").toLowerCase();
const extractImage = (d) => {
  const url =
    d?.image_url ||
    d?.Result?.image_url ||
    d?.Result?.image_urls?.[0] ||
    d?.data?.image_url ||
    d?.data?.image_urls?.[0] ||
    null;
  if (url) return { kind: "url", value: url };
  const b64 =
    d?.Result?.binary_data_base64?.[0] ||
    d?.Result?.data?.binary_data_base64?.[0] ||
    d?.data?.binary_data_base64?.[0] ||
    null;
  if (b64) return { kind: "base64", value: b64 };
  return null;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * 生成图片。返回 { taskId, image: { kind: "url"|"base64", value } }。
 * 只接收脱敏 visualPrompt，绝不接收原始心声文本。
 */
async function generateImage({ visualPrompt }) {
  const config = assertConfigured();

  const submit = await signedRequest({
    action: config.submitAction,
    config,
    body: { req_key: config.reqKey, prompt: visualPrompt },
  });

  const immediate = extractImage(submit);
  if (immediate) {
    return { taskId: extractTaskId(submit) || `jm-${Date.now()}`, image: immediate };
  }

  const taskId = extractTaskId(submit);
  if (!taskId) {
    console.warn("[jimeng] no task id in submit response");
    throw providerError();
  }

  for (let attempt = 0; attempt < config.pollAttempts; attempt += 1) {
    if (attempt > 0) await sleep(config.pollIntervalMs);

    const result = await signedRequest({
      action: config.resultAction,
      config,
      body: { req_key: config.reqKey, task_id: taskId },
    });

    const image = extractImage(result);
    if (image) return { taskId, image };

    const status = extractStatus(result);
    if (["failed", "fail", "error", "cancelled", "canceled"].includes(status)) {
      console.warn("[jimeng] task failed, status:", status);
      throw providerError();
    }
  }

  throw modelTimeout(); // 轮询窗口内未完成
}

module.exports = { generateImage };

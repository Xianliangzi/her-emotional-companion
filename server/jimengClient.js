import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const DEFAULT_ENDPOINT = "https://visual.volcengineapi.com";
const DEFAULT_REGION = "cn-north-1";
const DEFAULT_SERVICE = "cv";
const DEFAULT_SUBMIT_ACTION = "JimengT2IV40SubmitTask";
const DEFAULT_RESULT_ACTION = "JimengT2IV40GetResult";
const DEFAULT_VERSION = "2024-06-06";
const DEFAULT_REQ_KEY = "t2i_v40_jimeng";
const DEFAULT_POLL_INTERVAL_MS = 1800;
const DEFAULT_POLL_ATTEMPTS = 24;

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function hmac(key, value, encoding) {
  return crypto.createHmac("sha256", key).update(value).digest(encoding);
}

function getSigningKey(secretKey, date, region, service) {
  const dateKey = hmac(secretKey, date);
  const regionKey = hmac(dateKey, region);
  const serviceKey = hmac(regionKey, service);

  return hmac(serviceKey, "request");
}

function getAmzDate(date = new Date()) {
  return date.toISOString().replace(/[:-]|\.\d{3}/g, "");
}

function buildQuery(params) {
  return new URLSearchParams(params).toString();
}

function extractImageUrl(data) {
  return (
    data?.generatedImage ||
    data?.imageUrl ||
    data?.image_url ||
    data?.url ||
    data?.Result?.image_url ||
    data?.Result?.ImageUrl ||
    data?.Result?.image_urls?.[0] ||
    data?.Result?.ImageUrls?.[0] ||
    data?.Result?.data?.image_urls?.[0] ||
    data?.data?.image_url ||
    data?.data?.image_urls?.[0] ||
    data?.data?.urls?.[0] ||
    null
  );
}

function extractImageBase64(data) {
  return (
    data?.imageBase64 ||
    data?.image_base64 ||
    data?.Result?.image_base64 ||
    data?.Result?.binary_data_base64?.[0] ||
    data?.Result?.data?.binary_data_base64?.[0] ||
    data?.data?.image_base64 ||
    data?.data?.binary_data_base64?.[0] ||
    null
  );
}

function normalizeGeneratedImage(value) {
  if (!value) {
    return null;
  }

  if (typeof value === "string" && value.startsWith("data:")) {
    return value;
  }

  if (typeof value === "string" && /^https?:\/\//.test(value)) {
    return value;
  }

  return `data:image/png;base64,${value}`;
}

function extractTaskId(data) {
  return (
    data?.taskId ||
    data?.task_id ||
    data?.Result?.task_id ||
    data?.Result?.TaskId ||
    data?.data?.task_id ||
    null
  );
}

function extractStatus(data) {
  return String(
    data?.status ||
      data?.Status ||
      data?.Result?.status ||
      data?.Result?.Status ||
      data?.data?.status ||
      "",
  ).toLowerCase();
}

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function getVolcengineConfig(env = process.env) {
  return {
    apiUrl: env.JIMENG_API_URL || env.JIMENG_BASE_URL || "",
    apiKey: env.JIMENG_API_KEY || env.JIMENG_TOKEN || "",
    accessKeyId:
      env.JIMENG_ACCESS_KEY_ID || env.VOLCENGINE_ACCESS_KEY_ID || env.VOLCENGINE_AK || "",
    secretAccessKey:
      env.JIMENG_SECRET_ACCESS_KEY ||
      env.VOLCENGINE_SECRET_ACCESS_KEY ||
      env.VOLCENGINE_SK ||
      "",
    endpoint: env.JIMENG_ENDPOINT || DEFAULT_ENDPOINT,
    region: env.JIMENG_REGION || DEFAULT_REGION,
    service: env.JIMENG_SERVICE || DEFAULT_SERVICE,
    submitAction: env.JIMENG_SUBMIT_ACTION || DEFAULT_SUBMIT_ACTION,
    resultAction: env.JIMENG_RESULT_ACTION || DEFAULT_RESULT_ACTION,
    version: env.JIMENG_VERSION || DEFAULT_VERSION,
    reqKey: env.JIMENG_REQ_KEY || DEFAULT_REQ_KEY,
    useReferenceImage: env.JIMENG_USE_REFERENCE_IMAGE === "true",
    pollIntervalMs: Number(env.JIMENG_POLL_INTERVAL_MS) || DEFAULT_POLL_INTERVAL_MS,
    pollAttempts: Number(env.JIMENG_POLL_ATTEMPTS) || DEFAULT_POLL_ATTEMPTS,
  };
}

async function readReferenceImageBase64(referenceImage, root) {
  if (!referenceImage || !referenceImage.startsWith("/assets/")) {
    return null;
  }

  const filePath = path.join(root, "public", referenceImage);
  const buffer = await fs.readFile(filePath);

  return buffer.toString("base64");
}

async function signedVolcengineRequest({ action, body, config }) {
  const endpoint = new URL(config.endpoint);
  const payload = JSON.stringify(body);
  const payloadHash = sha256(payload);
  const now = new Date();
  const xDate = getAmzDate(now);
  const shortDate = xDate.slice(0, 8);
  const query = buildQuery({
    Action: action,
    Version: config.version,
  });
  const canonicalHeaders = [
    "content-type:application/json",
    `host:${endpoint.host}`,
    `x-content-sha256:${payloadHash}`,
    `x-date:${xDate}`,
  ].join("\n");
  const signedHeaders = "content-type;host;x-content-sha256;x-date";
  const canonicalRequest = [
    "POST",
    endpoint.pathname || "/",
    query,
    `${canonicalHeaders}\n`,
    signedHeaders,
    payloadHash,
  ].join("\n");
  const credentialScope = `${shortDate}/${config.region}/${config.service}/request`;
  const stringToSign = [
    "HMAC-SHA256",
    xDate,
    credentialScope,
    sha256(canonicalRequest),
  ].join("\n");
  const signingKey = getSigningKey(
    config.secretAccessKey,
    shortDate,
    config.region,
    config.service,
  );
  const signature = hmac(signingKey, stringToSign, "hex");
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
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};

  if (!response.ok || data?.ResponseMetadata?.Error) {
    const errorMessage =
      data?.ResponseMetadata?.Error?.Message ||
      data?.ResponseMetadata?.Error?.Code ||
      `Jimeng request failed with ${response.status}`;
    const error = new Error(errorMessage);
    error.details = data;
    throw error;
  }

  return data;
}

function buildSubmitBody({ prompt, referenceImageBase64, config }) {
  const body = {
    req_key: config.reqKey,
    prompt,
  };

  if (config.useReferenceImage && referenceImageBase64) {
    body.binary_data_base64 = [referenceImageBase64];
  }

  return body;
}

async function waitForVolcengineResult({ taskId, config }) {
  for (let index = 0; index < config.pollAttempts; index += 1) {
    if (index > 0) {
      await sleep(config.pollIntervalMs);
    }

    const data = await signedVolcengineRequest({
      action: config.resultAction,
      config,
      body: {
        req_key: config.reqKey,
        task_id: taskId,
      },
    });
    const imageUrl = extractImageUrl(data);
    const imageBase64 = extractImageBase64(data);
    const status = extractStatus(data);

    if (imageUrl || imageBase64) {
      return {
        generatedImage: normalizeGeneratedImage(imageUrl || imageBase64),
        providerPayload: data,
      };
    }

    if (["failed", "fail", "error", "cancelled", "canceled"].includes(status)) {
      throw new Error("Jimeng image task failed.");
    }
  }

  throw new Error("Jimeng image task timed out.");
}

export function hasJimengCredentials(env = process.env) {
  const config = getVolcengineConfig(env);

  return Boolean(
    (config.apiUrl && config.apiKey) || (config.accessKeyId && config.secretAccessKey),
  );
}

async function generateViaBearerApi({ prompt, referenceImage, root, config }) {
  const referenceImageBase64 = referenceImage
    ? await readReferenceImageBase64(referenceImage, root)
    : null;
  const response = await fetch(config.apiUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      prompt,
      referenceImage,
      referenceImageBase64,
    }),
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};

  if (!response.ok) {
    throw new Error(data?.message || `API request failed with ${response.status}`);
  }

  return {
    generatedImage: normalizeGeneratedImage(
      extractImageUrl(data) || extractImageBase64(data),
    ),
    provider: "custom",
    providerPayload: data,
  };
}

export async function generateJimengImage({ prompt, referenceImage, root }) {
  const config = getVolcengineConfig();

  if (config.apiUrl && config.apiKey) {
    return generateViaBearerApi({
      prompt,
      referenceImage,
      root,
      config,
    });
  }

  if (!config.accessKeyId || !config.secretAccessKey) {
    return {
      disabled: true,
      reason: "missing_credentials",
    };
  }

  const referenceImageBase64 = config.useReferenceImage
    ? await readReferenceImageBase64(referenceImage, root)
    : null;
  const submitData = await signedVolcengineRequest({
    action: config.submitAction,
    config,
    body: buildSubmitBody({
      prompt,
      referenceImageBase64,
      config,
    }),
  });
  const immediateImageUrl = extractImageUrl(submitData);
  const immediateImageBase64 = extractImageBase64(submitData);

  if (immediateImageUrl || immediateImageBase64) {
    return {
      generatedImage: normalizeGeneratedImage(
        immediateImageUrl || immediateImageBase64,
      ),
      provider: "jimeng",
      providerPayload: submitData,
    };
  }

  const taskId = extractTaskId(submitData);

  if (!taskId) {
    throw new Error("Jimeng did not return a task id.");
  }

  const result = await waitForVolcengineResult({ taskId, config });

  return {
    ...result,
    provider: "jimeng",
    taskId,
  };
}

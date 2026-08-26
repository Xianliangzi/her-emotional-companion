"use strict";

/**
 * 统一错误结构（docs/openapi.yaml ErrorResponse）
 * 面向用户的 message 不得包含供应商响应、堆栈、密钥、内部 URL 或审核细节。
 */

const STATUS_BY_CODE = {
  INVALID_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  RATE_LIMITED: 429,
  CONTENT_REJECTED: 422,
  MODEL_TIMEOUT: 504,
  PROVIDER_ERROR: 502,
  STORAGE_ERROR: 500,
  INTERNAL_ERROR: 500,
};

class ApiError extends Error {
  constructor(code, message, { retryable = false, details = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.retryable = retryable;
    this.details = details;
  }
}

const invalidRequest = (message) => new ApiError("INVALID_REQUEST", message);
const unauthorized = () => new ApiError("UNAUTHORIZED", "请先登录。");
const forbidden = () => new ApiError("FORBIDDEN", "没有权限执行此操作。");
const rateLimited = (retryAfterSeconds) =>
  new ApiError("RATE_LIMITED", "操作太频繁，请稍后再试。", {
    retryable: true,
    details: { retryAfterSeconds },
  });
const contentRejected = () => new ApiError("CONTENT_REJECTED", "内容暂时无法处理。");
const modelTimeout = () => new ApiError("MODEL_TIMEOUT", "服务暂时没有回应。", { retryable: true });
const providerError = () => new ApiError("PROVIDER_ERROR", "服务暂时不可用。", { retryable: true });
const storageError = () => new ApiError("STORAGE_ERROR", "存储服务暂时不可用。", { retryable: true });
const internalError = () => new ApiError("INTERNAL_ERROR", "服务出现异常。", { retryable: true });

function httpStatusOf(error) {
  return STATUS_BY_CODE[error.code] ?? 500;
}

function toErrorBody(error, requestId) {
  const body = {
    ok: false,
    requestId,
    error: {
      code: error.code ?? "INTERNAL_ERROR",
      message: error.message || "服务出现异常。",
      retryable: error.retryable === true,
    },
  };
  if (error.details) {
    body.error.details = error.details;
  }
  return body;
}

module.exports = {
  ApiError,
  invalidRequest,
  unauthorized,
  forbidden,
  rateLimited,
  contentRejected,
  modelTimeout,
  providerError,
  storageError,
  internalError,
  httpStatusOf,
  toErrorBody,
};

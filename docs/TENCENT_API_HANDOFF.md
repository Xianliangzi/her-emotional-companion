# her. 腾讯 API 实施交接单

版本：v1，2026-08-16
完整机器可读定义：[openapi.yaml](./openapi.yaml)

## 1. 腾讯接到仓库后要完成什么

1. 在 CloudBase 创建三个 HTTP 云函数或一个带三个路由的云托管服务：
   - `POST /api/v1/respond`
   - `POST /api/v1/memory-images`
   - `POST /api/v1/reviews`
2. 每个接口校验 CloudBase 登录态，从服务端上下文取得用户 ID；禁止信任请求体中的用户 ID。
3. 把模型和图片服务密钥配置在云函数环境变量中，禁止放入 `VITE_*` 或返回给浏览器。
4. 配置网关超时、频率限制、CORS、日志脱敏和统一错误结构。
5. 将正式 API 根地址提供给前端环境变量 `VITE_HER_API_BASE_URL`。同域部署时保持 `/api` 即可。
6. 按本文末尾验收清单联调。腾讯负责云端实现、部署与上线；产品仓库只维护调用合同与前端降级。

## 2. 上线顺序

### P0：回应接口

`POST /api/v1/respond` 接收一条心声、用户确认的情绪、少量上下文，返回结构化回应。模型不得直接修改成长数值、关系阶段或永久印记；这些由前端确定性引擎计算。

强制要求：

- `responseTitle` 最多 24 个中文字符；`responseText` 最多 120 个中文字符。
- 不诊断、不说教、不承诺治疗效果、不制造用户未说过的事实。
- 只能返回 OpenAPI 枚举内的 `reactionCode`。
- 接口失败时前端使用现有本地回应，因此不要在云端写入半成品记忆。

### P1：图片接口

`POST /api/v1/memory-images` 只接收已经整理过的 `visualPrompt`，不接收原始心声 `text`。腾讯负责安全审核、调用供应商、将图片转存到 CloudBase 存储，并返回稳定的 HTTPS 地址。

推荐异步行为：60 秒内可完成则返回 `ready`；否则返回 `processing + taskId`，后续由腾讯扩展任务查询/回调。当前前端第一版优先支持同步 `ready`。

删除记忆时，腾讯应通过数据库触发器或定时清理同步删除不再被引用的生成图片。

### P2：周期回望

`POST /api/v1/reviews` 只对请求中提供的记忆摘要进行归纳，不允许模型从其他用户数据检索。所有引用必须返回 `memoryIds`，前端据此核验，无法核验的句子不展示。

## 3. 鉴权和请求规范

- 浏览器请求使用 `credentials: include`。
- 腾讯服务从 CloudBase 会话或网关注入身份取得 `uid`。
- 未登录统一返回 HTTP `401`、错误码 `UNAUTHORIZED`。
- 请求头 `X-Request-Id` 由前端生成；服务端原样返回，缺失时服务端生成。
- JSON 请求最大 32 KB；心声正文最大 2,000 字符；上下文最多 8 条。
- 同一用户建议限流：回应 20 次/小时，图片 10 次/日，回望 12 次/日。具体额度可由腾讯运营配置。
- 日志只保存 requestId、uid 哈希、接口、耗时、模型、token/计费量和错误码；不得记录心声、提示词或图片正文。

## 4. 统一错误结构

```json
{
  "ok": false,
  "requestId": "2f04...",
  "error": {
    "code": "MODEL_TIMEOUT",
    "message": "服务暂时没有回应。",
    "retryable": true
  }
}
```

必须实现的错误码：`INVALID_REQUEST`、`UNAUTHORIZED`、`FORBIDDEN`、`RATE_LIMITED`、`CONTENT_REJECTED`、`MODEL_TIMEOUT`、`PROVIDER_ERROR`、`STORAGE_ERROR`、`INTERNAL_ERROR`。

面向用户的 `message` 不得包含供应商响应、堆栈、密钥、内部 URL 或审核细节。

## 5. 隐私边界

| 数据 | 对话模型 | 图片模型 | CloudBase |
|---|---:|---:|---:|
| 原始心声 | 允许，限单次生成 | 禁止 | 保存于用户记忆 |
| 确认后的情绪 | 允许 | 允许 | 保存 |
| 最近记忆摘要 | 最多 8 条 | 禁止 | 已存在 |
| 脱敏视觉提示词 | 可生成 | 允许 | 随记忆保存 |
| 用户邮箱/手机号/uid | 禁止发送供应商 | 禁止 | 仅鉴权使用 |

若模型供应商支持“不用于训练/零保留”，腾讯必须开启，并在上线交接中记录具体配置。

## 6. CloudBase 建议存储

- `memories`：当前产品已使用，继续以 `user_id` 隔离。
- `ai_requests`：仅运营元数据，字段建议 `request_id`、`user_id_hash`、`route`、`provider`、`model`、`latency_ms`、`status`、`error_code`、`created_at`。
- 生成图片：`users/{uid}/memories/{memoryId}/{taskId}.webp`，数据库只保存 CDN/CloudBase 文件地址。

服务端在返回结果前验证 `memoryId` 属于当前登录用户。所有数据库安全规则由腾讯配置并测试。

## 7. 前端已经准备好的内容

- 调用层：[companionApiClient.js](../src/utils/companionApiClient.js)
- 当前本地图片代理：`POST /api/generate-emotion-image`，仅用于开发兼容；正式接口以 `/api/v1/memory-images` 为准。
- `VITE_HER_API_BASE_URL` 未填写时默认请求同域 `/api`。
- 对话 API 未上线前继续使用 `responseEngine.js`，不会阻断记录。
- 图片接口失败时继续显示固定情绪图。

## 8. 腾讯联调验收清单

- [ ] 未登录请求返回 401，且无法通过伪造 userId 越权。
- [ ] 三个成功响应符合 `openapi.yaml`，没有额外自由文本字段。
- [ ] 重复相同 `X-Request-Id` 不会产生重复计费任务（建议幂等 10 分钟）。
- [ ] 回应超时/500 时，前端仍能完成本地记录。
- [ ] 图片请求中不存在原始心声、邮箱、手机号和 uid。
- [ ] 图片已转存到腾讯控制的存储，不直接长期依赖供应商临时 URL。
- [ ] 回望的每条 observation 都含有效 `memoryIds`。
- [ ] 日志抽查不包含用户正文和密钥。
- [ ] 删除记忆后，对应生成图片最终被清理。
- [ ] 提供测试环境 API 地址、测试账号、模型名称、额度、超时和负责人。

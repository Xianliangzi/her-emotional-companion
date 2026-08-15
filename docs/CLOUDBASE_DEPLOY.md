# companion-api 云函数部署交接（腾讯侧）

云函数目录：`cloudfunctions/companion-api/`（Node.js ≥18，CommonJS）

按 `docs/TENCENT_API_HANDOFF.md` 与 `docs/openapi.yaml` 实现，三个接口共用一个函数：

| 路由 | 优先级 | 供应商 | 限流（可 env 覆盖） |
|------|--------|--------|---------------------|
| `POST /v1/respond` | P0 | LLM（OpenAI 兼容协议） | 20 次/小时/用户 |
| `POST /v1/memory-images` | P1 | 即梦（火山引擎 Visual API） | 10 次/天/用户 |
| `POST /v1/reviews` | P2 | LLM | 12 次/天/用户 |

## 1. 环境变量（全部在云函数配置，禁止进入前端仓库）

### LLM（respond / reviews）

| 变量 | 示例 | 说明 |
|------|------|------|
| `HER_LLM_BASE_URL` | `https://api.hunyuan.cloud.tencent.com/v1` | OpenAI 兼容 chat/completions 基地址 |
| `HER_LLM_API_KEY` | — | 服务端密钥 |
| `HER_LLM_MODEL` | `hunyuan-turbos-latest` | 模型名 |
| `HER_LLM_TIMEOUT_MS` | `20000` | 默认 20s |

### 即梦（memory-images）

| 变量 | 默认 | 说明 |
|------|------|------|
| `JIMENG_ACCESS_KEY_ID` | — | 火山引擎 AK（必填） |
| `JIMENG_SECRET_ACCESS_KEY` | — | 火山引擎 SK（必填） |
| `JIMENG_ENDPOINT` | `https://visual.volcengineapi.com` | |
| `JIMENG_REGION` | `cn-north-1` | |
| `JIMENG_REQ_KEY` | `t2i_v40_jimeng` | 即梦 V4 文生图 |
| `JIMENG_POLL_INTERVAL_MS` | `1500` | 轮询间隔 |
| `JIMENG_POLL_ATTEMPTS` | `20` | 轮询次数（约 30s，配合函数超时） |

### 限流与 CORS（可选）

| 变量 | 默认 |
|------|------|
| `RATE_LIMIT_RESPEND_PER_HOUR` | `20` |
| `RATE_LIMIT_IMAGES_PER_DAY` | `10` |
| `RATE_LIMIT_REVIEWS_PER_DAY` | `12` |
| `CORS_ALLOW_ORIGIN` | `*`（上线后应改为正式域名） |

## 2. 部署步骤

1. 控制台新建云函数 `companion-api`，运行 Node.js 18+，内存 256MB
2. **超时配置**：`/v1/memory-images` 需要轮询即梦任务，**建议函数超时 ≥ 60s**（LLM 接口 20s 内完成）
3. 上传 `cloudfunctions/companion-api/` 目录，安装依赖（`@cloudbase/node-sdk ^2.7.0`）
4. 配置上述环境变量
5. 开启**云接入（HTTP 访问服务）**：
   - 路径 `/api/v1/{function}` 或直接映射根路径，最终前端 `VITE_HER_API_BASE_URL` 指向该地址（见 §5）
   - **鉴权方式必须开启「登录鉴权」**：云接入会把终端用户 uid 注入 `event.userInfo.uid`，函数据此识别用户。未登录请求一律 401，这与「数据库仅登录用户可访问」的策略一致
   - 需允许 `OPTIONS`（CORS 预检）

## 3. 依赖的集合与权限

| 集合 | 用途 | 权限要求 |
|------|------|---------|
| `memories` | 用户记忆（前端直读直写） | 自定义规则 `{"read": "auth.openid == resource.user_id", "write": "auth.openid == resource.user_id"}`（字段一致性已于 2026-08-16 核实） |
| `ai_requests` | 运营日志/限流/幂等 | 仅云函数读写（服务端访问不受安全规则限制，无需开放客户端权限） |

云函数内部还会校验 `memoryId` 归属（`memories.id` + `user_id`），双保险防越权。

**注意**：`ai_requests` 需在控制台手动创建。若不想手工建，可临时给云函数加启动时 `db.createCollection("ai_requests")` 兜底，但推荐手工创建。

## 4. 图片存储

- 生成图片转存到 CloudBase 存储：`users/{uid}/memories/{memoryId}/{taskId}.{webp|png|jpg}`
- 返回 `getTempFileURL` 的临时地址（当前实现）
- 若要长期稳定地址，两个选项：
  a. 存储桶「所有用户可读」（图片内容是脱敏视觉意象，不含原始心声，可接受）
  b. 前端用 `fileID` 换取临时链接（`getTempFileURL` 支持客户端调用）
- 存储安全规则建议：读写仅创建者/登录用户，云函数侧不受限

## 5. 前端对接

前端 `companionApiClient.js` 使用 `VITE_HER_API_BASE_URL`（默认 `/api`）。云接入地址确定后：

- 本地联调：`.env` 加 `VITE_HER_API_BASE_URL=https://<env>.service.tcloudbase.com/api`（并把该测试地址加入安全域名）
- 上线：静态托管同域，用路径重写指向云接入

超时：前端 respond/reviews 12s，memory-images 65s（需与服务端超时匹配）。

## 6. 错误码与行为（联调用）

| code | HTTP | 场景 | retryable |
|------|------|------|-----------|
| `INVALID_REQUEST` | 400 | 参数不合法 / memoryId 不属于当前用户 | false |
| `UNAUTHORIZED` | 401 | 云接入未带登录态 | false |
| `RATE_LIMITED` | 429 | 超限流（details.retryAfterSeconds） | true |
| `CONTENT_REJECTED` | 422 | 模型两次输出不合格（respond/reviews） | false |
| `MODEL_TIMEOUT` | 504 | LLM 超时 / 即梦轮询超窗口 | true |
| `PROVIDER_ERROR` | 502 | 供应商异常 | true |
| `STORAGE_ERROR` | 500 | 图片转存失败 | true |
| `INTERNAL_ERROR` | 500 | 未配置密钥等内部错误 | true |

- 幂等：同 `X-Request-Id`（同用户、同路由）10 分钟内重放返回原响应并带 `replayed: true`，不重复计费
- 前端契约：失败时前端本地兜底回应，云端不写半成品记忆

## 7. 联调自检清单

- [ ] 未登录（无 CloudBase 会话）直接 curl 三个接口 → 401
- [ ] 登录用户 respond：返回 responseTitle/responseText/reactionCode/memoryTheme/memoryKeywords/visualPrompt，长度符合 openapi 约束
- [ ] respond 传入他人 memoryId → 400
- [ ] 同 X-Request-Id 重发 → 200 + `replayed: true`，ai_requests 不新增计费记录
- [ ] 连续调用 21 次 respond（1 小时内）→ 429
- [ ] memory-images：返回 `users/{uid}/memories/{memoryId}/...` 下的存储文件，imageUrl 可访问
- [ ] reviews：observations[].memoryIds 全部 ⊆ 请求提供的 id
- [ ] ai_requests 集合无用户正文（只有元数据与响应快照）

## 8. 隐私红线

- LLM/即梦密钥只在云函数环境变量
- memory-images 只收 `visualPrompt`（脱敏），原始心声不发给图片供应商
- `ai_requests` 只存 uid 哈希、requestId、模型、耗时、错误码
- 面向用户的错误 message 不含供应商响应/堆栈/密钥

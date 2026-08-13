# Workbuddy Handoff

项目：`her-emotional-companion`

当前定位：私人树洞日记本 / 情绪生命体 / 可生长的心声时间轴。  
不是 AI 聊天，也不是情绪管理工具。

## 当前完成

- 后端已从 Supabase 迁移到腾讯云开发 CloudBase
- 前端 SDK 使用 `@cloudbase/js-sdk` v3.7.1
- 邮箱登录改为 CloudBase 邮箱+密码模式（登录 + 注册验证码两步）
- 记忆存储使用 CloudBase 文档数据库（`app.database()` → `memories` 集合）
- 认证状态使用 v3 API：`auth.getSession()` / `auth.onAuthStateChange()`
- 本地图片生成代理保留（`/api/generate-emotion-image`）
- 旧 Supabase 文件已清理

## 关键文件

- src/App.jsx — 主应用，CloudBase session 管理
- src/lib/cloudbaseClient.js — CloudBase SDK 初始化
- src/components/AuthGate.jsx — 邮箱+密码登录/注册 UI
- src/utils/cloudbaseMemoryStore.js — CloudBase 文档数据库 CRUD
- src/utils/memoryEngine.js — 情绪识别 + 亲近度计算（未改动）
- .env.example — 环境变量模板

## 现在的运行逻辑

- 未配置 CloudBase 时，页面显示引导状态
- 配置后，用户通过邮箱+密码登录或注册
- 注册流程：输入邮箱+密码 → CloudBase 发送验证码 → 输入验证码 → 自动登录
- 登录后每次输入心声生成一条 memory
- memory 保存到 CloudBase `memories` 集合，按 `user_id` 隔离
- 时间轴页支持查询、筛选、删除、清空

## 需要的配置

### 1. 环境变量

复制 `.env.example` 为 `.env`，填入：

- `VITE_CLOUDBASE_ENV` — CloudBase 环境 ID（已有：`her-d6g60gj1a0c6ab449`）
- `VITE_CLOUDBASE_ACCESS_KEY` — Publishable Key（可选，v3 数据库 HTTP API 可能需要）
  - 前往 云开发平台 > API Key 配置 生成

### 2. CloudBase 控制台配置

- **开启邮箱登录**：身份认证 > 登录授权 > 开启邮箱登录
- **配置发件邮箱**：配置发件人 > 填入 SMTP 信息（QQ/163/腾讯企业邮箱等）
- **设置应用配置**：应用名称 + 自动跳转链接（设为 `http://127.0.0.1:5173` 用于本地开发）
- **安全域名**：添加 `127.0.0.1:5173` 到安全域名列表
- **创建 `memories` 集合**：文档数据库中创建 `memories` 集合
- **设置安全规则**（可选但推荐）：
  ```json
  {
    "read": "auth.uid == doc.user_id",
    "write": "auth.uid == doc.user_id"
  }
  ```

## 图片生成

目前图片生成仍为"预留接法"：

- 有本地 Node 代理（即梦/火山引擎）
- 没有真实 API 时，继续用固定图兜底
- 如果要上 CloudBase，建议把图片生成代理迁到云函数

## 目前状态

- 代码迁移完成，构建通过
- 需要完成 CloudBase 控制台配置后才能实际运行
- 还没接真实图片生成生产接口
- 还没做部署和域名

## 下一步建议

优先级顺序：

1. 完成 CloudBase 控制台配置（邮箱登录 + 发件邮箱 + 安全域名）
2. 本地启动验证邮箱登录流程
3. 创建 memories 集合并测试记忆存储
4. 接真实图片生成 API
5. 部署上线

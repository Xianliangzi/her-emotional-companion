# Workbuddy Handoff

项目：`her-emotional-companion`

当前定位：私人树洞日记本 / 情绪生命体 / 可生长的心声时间轴。  
不是 AI 聊天，也不是情绪管理工具。

## 当前完成

- 已把页面改成账号体系，登录后才能使用
- 已接入 Supabase Auth + 每用户独立记忆存储
- 已把记忆、亲近度、删除记录都绑定到 `user_id`
- 已保留情绪图生成的预留字段：
  - `imagePrompt`
  - `referenceImage`
  - `generatedImage`
- 当前页面仍优先展示固定图，避免后续接真实 API 时推翻页面
- 已有本地图片生成代理，接口为 `/api/generate-emotion-image`

## 关键文件

- [src/App.jsx](/Users/dukexin/Desktop/网页素材/src/App.jsx)
- [src/lib/supabaseClient.js](/Users/dukexin/Desktop/网页素材/src/lib/supabaseClient.js)
- [src/utils/supabaseMemoryStore.js](/Users/dukexin/Desktop/网页素材/src/utils/supabaseMemoryStore.js)
- [src/utils/memoryEngine.js](/Users/dukexin/Desktop/网页素材/src/utils/memoryEngine.js)
- [supabase/schema.sql](/Users/dukexin/Desktop/网页素材/supabase/schema.sql)
- [.env.example](/Users/dukexin/Desktop/网页素材/.env.example)
- [README.md](/Users/dukexin/Desktop/网页素材/README.md)

## 现在的运行逻辑

- 未配置 Supabase 时，页面会显示引导状态
- 配置 Supabase 后，用户通过邮箱 magic link 登录
- 每次输入心声都会生成一条 memory
- memory 会保存到 Supabase，按用户隔离
- 时间轴页支持查询、筛选、删除、清空

## Supabase 需要的配置

复制 `.env.example` 为 `.env`，至少填：

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

然后在 Supabase SQL 编辑器执行：

- `supabase/schema.sql`

## 图片生成

目前图片生成还是“预留接法”：

- 有本地 Node 代理
- 没有真实 API 时，继续用固定图兜底
- 如果要上腾讯云，建议把图片生成代理迁到云函数 / HTTP 服务

## 重要建议

如果要长期上线，建议不要把 Supabase 当唯一底座。  
原因是登录和记忆读写都依赖海外公网可达性，国内网络稳定性不一定够。

更稳的路线：

1. 前端继续保留现在这套 React + Vite
2. 后端切到腾讯云 / CloudBase / 云函数 / 国内数据库
3. 图片生成 API 也尽量接国内可达服务

## 目前状态

- 本地原型可跑
- 代码已具备账号隔离
- 还没完成腾讯侧后端迁移
- 还没接真实图片生成生产接口

## 下一步建议

优先级顺序：

1. 确认腾讯云后端方案
2. 把登录和记忆存储迁过去
3. 再接真实图片生成 API
4. 最后再做部署和域名


# her. 会生长的心声日记

这是一个 React + Vite 单页网页原型。它的定位不是 AI 聊天，也不是情绪管理工具，而是一个私人树洞日记本：用户把某一刻的心声交给她，她给一句很轻的回应，并把这一次心声保存成时间轴里的记忆。

当前版本已经切到账号体系：需要先登录，登录后才会显示她和你的记忆。记忆和亲近度都按用户独立保存。

## 当前功能

- 登录页：邮箱魔法链接登录
- 首页 / 生命体状态页：展示她当前的形态、亲近度、阶段、连续使用天数和最近状态
- 投放心声页：用户写下一句话或一段话，系统用本地关键词规则自动识别情绪
- 记忆生成页：展示“当时的她 + 情绪图 + 短回应 + 保存成功”
- 记忆时间轴页：像私人日记一样回看、查询、按情绪筛选、单条删除或清空
- 生命体演变：根据记忆数量、记录天数和连续使用天数计算亲近度，解锁初见、靠近、熟悉、共生阶段
- 人物生命体素材已处理为透明底 PNG，并保留原图备份

## 亲近度规则

亲近度会更重视“持续回来”，而不是同一天大量输入。当前公式为：记忆数量分 `min(记忆总数, 30) * 1.5`，记录天数分 `记录过的不同天数 * 5`，连续使用分 `连续天数 * 3`，最后四舍五入并封顶 100。阶段门槛为：0 条记忆是初见，35 以下是靠近，35 到 87 是熟悉，88 以上是共生。

## 情绪图生成预留

每条记忆已经预留图片生成字段，但页面仍显示当前固定情绪图，方便之后无缝接入固定 API：

- `imagePrompt`：根据统一风格提示词、情绪类型和用户心声生成的图片提示词
- `referenceImage`：当前情绪绑定的固定参考图，可作为未来 API 的风格参考或溶图输入
- `generatedImage`：未来 API 返回的新图地址；当前为 `null`

## 账号与数据

需要先在 Supabase 建一个项目，然后把 `.env.example` 复制成 `.env`，填入：

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

然后在 Supabase 的 SQL 编辑器里执行 `supabase/schema.sql`。这会创建：

- `memories` 表
- 每用户独立的 RLS 规则
- `auth.uid()` 隔离

这样每个用户的记忆、亲密度、删除记录、时间轴都会分开。

## API 接入

项目已经加了一个本地开发代理，地址是 `/api/generate-emotion-image`。它不会把密钥写进前端，只会从本地 `.env` 读取。

### 官方火山引擎 / 即梦

复制 `.env.example` 为 `.env`，填入：

- `JIMENG_ACCESS_KEY_ID`
- `JIMENG_SECRET_ACCESS_KEY`
- 可选的 `JIMENG_ENDPOINT` / `JIMENG_REGION` / `JIMENG_REQ_KEY`

### 兼容 Bearer Token 的第三方接口

如果你的服务不是 AK/SK，而是“接口地址 + token”，也可以填：

- `JIMENG_API_URL`
- `JIMENG_API_KEY`

如果没配置，网页会继续使用当前固定情绪图，不会报空白。

## 启动

```bash
pnpm install
pnpm dev
```

如果当前终端没有 `node` 或 `pnpm`，可以使用 Codex 桌面内置运行时。首次安装：

```bash
PATH=/Users/dukexin/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH \
/Users/dukexin/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node \
/Users/dukexin/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/pnpm/bin/pnpm.cjs install
```

启动开发服务器：

```bash
PATH=/Users/dukexin/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH \
/Users/dukexin/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node \
node_modules/vite/bin/vite.js --host 127.0.0.1
```

然后在另一个终端设置 `.env` 并重新启动开发服务器，API 才会生效。

## 素材位置

生命体素材：

```text
public/assets/lifeform/lifeform_idle.png
public/assets/lifeform/lifeform_resonating.png
public/assets/lifeform/lifeform_calm.png
public/assets/lifeform/lifeform_tired.png
public/assets/lifeform/lifeform_anxious.png
public/assets/lifeform/lifeform_low.png
public/assets/lifeform/lifeform_comforted.png
```

情绪空间图：

```text
public/assets/emotion-space/calm_space.png
public/assets/emotion-space/tired_space.png
public/assets/emotion-space/anxious_space.png
public/assets/emotion-space/low_space.png
public/assets/emotion-space/comforted_space.png
```

当前素材中缺少“疲惫”的生命体状态图，所以结果页会显示浅灰占位。补充图片后，把文件放到 `public/assets/lifeform/lifeform_tired.png`，再把 `src/data/emotionData.js` 里 `tired.lifeformImage` 从 `null` 改为 `"/assets/lifeform/lifeform_tired.png"` 即可。

## 部署提醒

这个版本的 API 接入依赖本地 Node 代理。直接放到纯静态托管（例如 GitHub Pages）时，图片生成接口不会工作；要上线真实生成，需要再加一个可运行的后端或 serverless 部署。

## 结构

```text
src/
  components/
    EmotionImage.jsx
    EmotionSelector.jsx
    InputState.jsx
    IntroState.jsx
    HistoryState.jsx
    LifeformStage.jsx
    ResonanceState.jsx
    ResultState.jsx
  data/
    emotionData.js
  utils/
    memoryEngine.js
  styles/
    global.css
  App.jsx
  main.jsx
```

## 交互流程

打开页面后会进入生命体状态页。点击“投放心声”后进入输入页，用户写下一句话或一段话。提交后系统会自动识别情绪，进入约 2.6 秒的接住状态，随后生成一条记忆，展示当时的生命体形态、情绪空间图和一句短回应。

右上角“记忆”可以打开情绪时间轴。记忆会跟着你的账号走，不再依赖单个浏览器。

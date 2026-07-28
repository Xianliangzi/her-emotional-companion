# her. 情绪陪伴网页原型

这是一个 React + Vite 单页网页原型，用于展示白色精神空间中的 AI 情绪陪伴体验。第一版只使用本地 mock 数据和本地图片，不接入 AI API、登录、数据库或后端。

## 当前功能

- 初见、输入、共振、结果四段式情绪陪伴流程
- 五类情绪选择：平静、疲惫、焦虑、低落、想被安慰
- 根据情绪展示对应生命体状态和情绪空间图
- 每次输入都会保存为一条本地情绪记忆
- “记忆”页面支持时间轴查询、情绪筛选、单条删除和清空记忆
- 人物生命体素材已处理为透明底 PNG，并保留原图备份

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
  styles/
    global.css
  App.jsx
  main.jsx
```

## 交互流程

打开页面后会进入初见状态。点击“靠近她”后进入输入状态，用户可以输入一句话并选择情绪。点击“让她感受”后进入约 2.6 秒的共振状态，随后展示对应的生命体状态、回应文案和今日情绪空间图。

右上角“记忆”可以打开情绪时间轴。记忆会保存在当前浏览器的 `localStorage` 中，刷新页面后仍会保留；如果换浏览器或清理浏览器数据，历史记录也会随之消失。

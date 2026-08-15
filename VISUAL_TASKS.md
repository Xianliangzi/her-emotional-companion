# her. 视觉素材对齐记录

## V0.4 接住过程与结果状态

现有素材已经覆盖通用接住过程和五种情绪结果，不再要求重新制作五张接住动作图。

### 交互结构

```text
用户确认情绪
→ lifeform_resonating.png 表现约 2.6 秒的接住过程
→ 切换到对应情绪生命体状态
→ 将结果状态路径保存到记忆快照
```

### 当前映射

| 情绪 | 接住过程 | 结果状态 |
|---|---|---|
| 平静 | `lifeform_resonating.png` | `lifeform_calm.png` |
| 疲惫 | `lifeform_resonating.png` | `lifeform_tired.png` |
| 焦虑 | `lifeform_resonating.png` | `lifeform_anxious.png` |
| 低落 | `lifeform_resonating.png` | `lifeform_low.png` |
| 想被安慰 | `lifeform_resonating.png` | `lifeform_comforted.png` |

素材目录：`public/assets/lifeform/`

原图备份目录：`public/assets/lifeform-original/`

### 疲惫素材说明

- 当前文件：`public/assets/lifeform/lifeform_tired.png`
- 原始备份：`public/assets/lifeform-original/lifeform_tired.png`
- 当前素材带白色背景，页面背景同为白色，可以先正常使用。
- 角色主体为白色半透明材质，普通亮度阈值抠图会误删主体，不能使用现有粗略抠图算法直接处理。
- 如果后续页面需要非白色背景，再单独进行高质量蒙版或原始渲染透明通道输出。

### 后续可能需要的视觉支持

- 五种接住过程的粒子、光线和节奏差异；
- 疲惫素材的高质量透明通道版本；
- 清晨、深夜和久别状态的正式视觉打磨；
- 长期成长形态与永久印记设计。

上述内容在进入具体实现前需要产品与视觉确认。

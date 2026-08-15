# her. V0.5 成长数据模型

## 原则

- 成长来自真实表达，不来自签到或操作次数。
- 离开不会导致长期形态或关系阶段退化。
- 同一天大量输入不能快速刷高成长。
- 所有情绪都形成不同的美，不存在正负经验值。
- 即时状态会自然淡化，长期形态不会随时间自动消失。
- 当前版本只建立数据语义，不决定最终视觉表现。

## 三层结构

### 即时状态 `immediateState`

由最近一条心声产生，持续 24 小时并自然淡化：

```text
emotionKey
secondaryEmotionKey
reactionCode
startedAt
expiresAt
remainingRatio
posture
motion
light
texture
```

这些字段是视觉语义，不直接绑定某一张图片或某个动画。

### 长期形态 `longTermShape`

七个内部参数，范围为 `0–100`：

| 参数 | 含义 |
|---|---|
| `softness` | 轮廓与动作的柔软程度 |
| `stability` | 重心与内部结构的稳定程度 |
| `sensitivity` | 对细微心声产生反应的敏锐程度 |
| `warmth` | 内部光和庇护感倾向 |
| `openness` | 轮廓展开与容纳空间倾向 |
| `layering` | 纹理、结构和记忆层次 |
| `luminosity` | 内部光的显现程度 |

主要情绪贡献 80%，可选伴随情绪贡献 20%。参数不代表健康分数，也不直接向用户展示。

### 关系阶段 `relationshipStage`

```text
awakening   初醒
approaching 靠近
recognition 认得
resonance   共鸣
symbiosis   共生
```

阶段综合考虑：

- 不同记录日数量；
- 每天最多计入两次的有效表达数；
- 从第一次到最近一次表达的时间跨度。

共鸣和共生必须满足最低相处天数，不能在短时间内刷取。

## 防刷与累积

- 每天前两条心声权重为 `1`。
- 当天后续心声按低权重递减，只保留细微影响。
- 长期参数由历史表达的加权倾向与表达深度共同决定。
- 删除记忆会重新计算相关成长；单纯离开不会扣除任何成长。

## 记忆字段

每条新记忆保存：

- `growthImpact`：这条心声对七个参数的影响向量；
- `stateSnapshot.growthBefore`：接住这条心声前的成长档案；
- `stateSnapshot.growthImpact`：该心声带来的影响。

未来接入正式形态视觉时，可以从这些数据生成可解释的部件、光线和动作组合。

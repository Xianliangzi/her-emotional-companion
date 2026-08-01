import React, { useMemo, useState } from "react";
import { emotionOptions } from "../data/emotionData.js";

function formatMemoryTime(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "时间未知";
  }

  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default function HistoryState({ memories, onBack, onDeleteMemory, onClearMemories }) {
  const [query, setQuery] = useState("");
  const [emotionFilter, setEmotionFilter] = useState("all");

  const filteredMemories = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return memories.filter((memory) => {
      const matchesEmotion =
        emotionFilter === "all" || memory.emotionKey === emotionFilter;
      const searchableText = `${memory.text || ""} ${memory.emotionLabel || ""} ${
        memory.responseTitle || ""
      } ${
        memory.responseText || ""
      }`.toLowerCase();

      return matchesEmotion && (!normalizedQuery || searchableText.includes(normalizedQuery));
    });
  }, [emotionFilter, memories, query]);

  return (
    <div className="state state--history">
      <section className="history-panel" aria-labelledby="history-title">
        <div className="history-header">
          <div>
            <p className="state-label">她记得这些时刻</p>
            <h1 id="history-title">心声时间轴</h1>
          </div>
          <button className="quiet-button" type="button" onClick={onBack}>
            返回
          </button>
        </div>

        <div className="history-tools" aria-label="查询情绪历史">
          <label className="history-search" htmlFor="memory-search">
            <span>查询</span>
            <input
              id="memory-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索你写过的话"
            />
          </label>

          <label className="history-filter" htmlFor="memory-emotion-filter">
            <span>情绪</span>
            <select
              id="memory-emotion-filter"
              value={emotionFilter}
              onChange={(event) => setEmotionFilter(event.target.value)}
            >
              <option value="all">全部</option>
              {emotionOptions.map((emotion) => (
                <option key={emotion.key} value={emotion.key}>
                  {emotion.label}
                </option>
              ))}
            </select>
          </label>

          <button
            className="quiet-button danger-button"
            type="button"
            onClick={onClearMemories}
            disabled={memories.length === 0}
          >
            清空记忆
          </button>
        </div>

        {filteredMemories.length > 0 ? (
          <ol className="memory-timeline">
            {filteredMemories.map((memory) => (
              <li className="memory-item" key={memory.id}>
                <div className="memory-point" aria-hidden="true" />
                <article className="memory-content">
                  <div className="memory-meta">
                    <time dateTime={memory.createdAt}>{formatMemoryTime(memory.createdAt)}</time>
                    <span>{memory.emotionLabel}</span>
                    <span>{memory.lifeformStageLabel}</span>
                  </div>
                  <div className="memory-visuals" aria-label="当时生成的记忆画面">
                    {memory.lifeformImage && (
                      <img
                        className="memory-lifeform-thumb"
                        src={memory.lifeformImage}
                        alt="当时的她"
                        draggable="false"
                      />
                    )}
                    {(memory.generatedImage || memory.emotionImage) && (
                      <img
                        className="memory-emotion-thumb"
                        src={memory.generatedImage || memory.emotionImage}
                        alt={`当时的情绪图：${memory.emotionImageTitle}`}
                        draggable="false"
                      />
                    )}
                  </div>
                  {memory.imageGenerationStatus === "ready" && (
                    <p className="memory-image-status">这一刻又长出了一张新的图</p>
                  )}
                  {memory.imageGenerationStatus === "fallback" && (
                    <p className="memory-image-status">这一刻先保留她熟悉的样子</p>
                  )}
                  {memory.imageGenerationStatus === "pending" && (
                    <p className="memory-image-status">她正在替这一刻慢慢织图</p>
                  )}
                  <p className="memory-title">{memory.responseTitle}</p>
                  {memory.responseText && (
                    <p className="memory-response">{memory.responseText}</p>
                  )}
                  <p className="memory-text">
                    {memory.text || "这一次，你只留下了一个情绪。"}
                  </p>
                  <button
                    className="memory-delete"
                    type="button"
                    onClick={() => onDeleteMemory(memory.id)}
                    aria-label={`删除 ${formatMemoryTime(memory.createdAt)} 的记忆`}
                  >
                    删除
                  </button>
                </article>
              </li>
            ))}
          </ol>
        ) : (
          <div className="history-empty" role="status">
            <p>{memories.length === 0 ? "还没有记忆。" : "没有找到对应的记忆。"}</p>
          </div>
        )}
      </section>
    </div>
  );
}

import React from "react";
import LifeformStage from "./LifeformStage.jsx";
import EmotionImage from "./EmotionImage.jsx";

export default function ResultState({ memory, onReset, onBackHome, onRetrySave }) {
  if (!memory) {
    return (
      <div className="state state--result">
        <section className="result-copy result-copy--empty" aria-live="polite">
          <p className="state-label">还没有生成新的记忆</p>
          <h1>她还在等你把第一句心声放下来。</h1>
          <button className="quiet-button quiet-button--primary" type="button" onClick={onReset}>
            投放心声
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="state state--result">
      <LifeformStage
        image={memory.lifeformImage}
        alt={`${memory.lifeformStageLabel}的情绪生命体`}
        variant="result"
      />

      <section className="result-copy" aria-live="polite">
        <p className="state-label">
          {memory.persistenceStatus === "saved"
            ? "记忆已保存"
            : memory.persistenceStatus === "failed"
              ? "记忆还没有保存"
              : "正在保存记忆"}
          {` · ${memory.emotionLabel}`}
        </p>
        <h1>{memory.responseTitle}</h1>
        <p>{memory.responseText}</p>
        <p className="recorded-text">她听见了：{memory.text}</p>
        {memory.persistenceStatus === "failed" && (
          <div className="save-notice save-notice--error" role="alert">
            <p>这段心声暂时只留在当前页面，还没有进入你的记忆。</p>
            <button className="quiet-button" type="button" onClick={onRetrySave}>
              再试一次保存
            </button>
          </div>
        )}
        {memory.persistenceStatus === "pending" && (
          <p className="save-notice" role="status">她正在替你收好这段心声。</p>
        )}
        <p className="generation-status">
          {memory.imageGenerationStatus === "ready"
            ? "这一刻的情绪图已经长出来了。"
            : memory.imageGenerationStatus === "fallback"
              ? "这一刻先用原来的样子陪着你，新的图晚一点再来。"
              : memory.imageGenerationStatus === "pending"
                ? "她正在把你的心声织成这一刻的图。"
                : "这一刻先用她熟悉的样子把你接住。"}
        </p>
        {memory.imageGenerationError && (
          <p
            className="generation-status"
            style={{ color: "#c88", fontSize: "0.8em", marginTop: "0.25em" }}
          >
            [诊断] {memory.imageGenerationError.code} (HTTP {memory.imageGenerationError.status}) — {memory.imageGenerationError.message}
            {memory.imageGenerationError.details && (
              <>
                <br />
                <span style={{ opacity: 0.8 }}>
                  receivedMemoryId={String(memory.imageGenerationError.details.receivedMemoryId || "?").slice(0, 60)} |
                  receivedUid={String(memory.imageGenerationError.details.receivedUid || "?").slice(0, 60)}
                </span>
                {memory.imageGenerationError.details.hint && (
                  <>
                    <br />
                    <span style={{ opacity: 0.6 }}>{memory.imageGenerationError.details.hint}</span>
                  </>
                )}
              </>
            )}
          </p>
        )}
      </section>

      <section className="emotion-space" aria-labelledby="emotion-space-title">
        <p id="emotion-space-title" className="section-kicker">
          这一刻的情绪图
        </p>
        <EmotionImage
          src={memory.generatedImage || memory.emotionImage}
          title={memory.emotionImageTitle}
        />
      </section>

      <div className="result-actions">
        <button className="quiet-button quiet-button--primary" type="button" onClick={onReset}>
          再投放心声
        </button>
        <button className="quiet-button" type="button" onClick={onBackHome}>
          回到她身边
        </button>
      </div>
    </div>
  );
}

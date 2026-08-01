import React from "react";
import LifeformStage from "./LifeformStage.jsx";
import EmotionImage from "./EmotionImage.jsx";

export default function ResultState({ memory, onReset, onBackHome }) {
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
        <p className="state-label">记忆已保存 · {memory.emotionLabel}</p>
        <h1>{memory.responseTitle}</h1>
        <p>{memory.responseText}</p>
        <p className="recorded-text">她听见了：{memory.text}</p>
        <p className="generation-status">
          {memory.imageGenerationStatus === "ready"
            ? "这一刻的情绪图已经长出来了。"
            : memory.imageGenerationStatus === "fallback"
              ? "这一刻先用原来的样子陪着你，新的图晚一点再来。"
              : memory.imageGenerationStatus === "pending"
                ? "她正在把你的心声织成这一刻的图。"
                : "这一刻先用她熟悉的样子把你接住。"}
        </p>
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

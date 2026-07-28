import React from "react";
import LifeformStage from "./LifeformStage.jsx";
import EmotionImage from "./EmotionImage.jsx";

export default function ResultState({ emotion, userText, onReset }) {
  return (
    <div className="state state--result">
      <LifeformStage
        image={emotion.lifeformImage}
        missingPath={emotion.missingLifeformPath}
        alt={`${emotion.label}状态的 AI 生命体`}
        variant="result"
      />

      <section className="result-copy" aria-live="polite">
        <p className="state-label">今日状态：{emotion.label}</p>
        <h1>{emotion.responseTitle}</h1>
        <p>{emotion.responseText}</p>
        {userText && <p className="recorded-text">她听见了：{userText}</p>}
      </section>

      <section className="emotion-space" aria-labelledby="emotion-space-title">
        <p id="emotion-space-title" className="section-kicker">
          今天的情绪空间
        </p>
        <EmotionImage src={emotion.emotionImage} title={emotion.imageTitle} />
      </section>

      <button className="quiet-button reset-button" type="button" onClick={onReset}>
        再告诉她一次
      </button>
    </div>
  );
}

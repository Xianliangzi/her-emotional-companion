import React, { useState } from "react";
import EmotionSelector from "./EmotionSelector.jsx";
import LifeformStage from "./LifeformStage.jsx";

export default function InputState({ selectedEmotion, onSelectEmotion, onSubmit }) {
  const [text, setText] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    onSubmit({
      text,
      emotionKey: selectedEmotion,
    });
  }

  return (
    <div className="state state--input">
      <LifeformStage
        image="/assets/lifeform/lifeform_idle.png"
        alt="靠近后的 AI 生命体"
        variant="near"
      />

      <form className="input-panel" onSubmit={handleSubmit}>
        <label className="prompt-label" htmlFor="emotion-entry">
          今天发生了什么？
        </label>
        <textarea
          id="emotion-entry"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="可以是一句话，也可以只写一个词。"
          rows={3}
        />

        <EmotionSelector
          selectedEmotion={selectedEmotion}
          onSelectEmotion={onSelectEmotion}
        />

        <button className="quiet-button quiet-button--primary" type="submit">
          让她感受
        </button>
      </form>
    </div>
  );
}

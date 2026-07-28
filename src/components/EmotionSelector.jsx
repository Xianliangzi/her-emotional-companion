import React from "react";
import { emotionOptions } from "../data/emotionData.js";

export default function EmotionSelector({ selectedEmotion, onSelectEmotion }) {
  return (
    <fieldset className="emotion-selector" aria-label="选择今天的情绪">
      {emotionOptions.map((emotion) => (
        <button
          key={emotion.key}
          className={emotion.key === selectedEmotion ? "is-selected" : ""}
          type="button"
          onClick={() => onSelectEmotion(emotion.key)}
          aria-pressed={emotion.key === selectedEmotion}
        >
          {emotion.label}
        </button>
      ))}
    </fieldset>
  );
}

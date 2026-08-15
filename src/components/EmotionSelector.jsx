import React from "react";
import { emotionOptions } from "../data/emotionData.js";

export default function EmotionSelector({
  selectedEmotion,
  onSelectEmotion,
  label = "选择今天的情绪",
  excludeEmotion,
  allowClear = false,
}) {
  return (
    <fieldset className="emotion-selector" aria-label={label}>
      {emotionOptions.filter((emotion) => emotion.key !== excludeEmotion).map((emotion) => (
        <button
          key={emotion.key}
          className={emotion.key === selectedEmotion ? "is-selected" : ""}
          type="button"
          onClick={() =>
            onSelectEmotion(
              allowClear && emotion.key === selectedEmotion ? null : emotion.key,
            )
          }
          aria-pressed={emotion.key === selectedEmotion}
        >
          {emotion.label}
        </button>
      ))}
    </fieldset>
  );
}

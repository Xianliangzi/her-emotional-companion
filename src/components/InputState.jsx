import React, { useState } from "react";
import LifeformStage from "./LifeformStage.jsx";
import EmotionSelector from "./EmotionSelector.jsx";
import { emotionData } from "../data/emotionData.js";
import { detectEmotionKey } from "../utils/memoryEngine.js";

const ENTRY_PROMPTS = [
  "今天有什么留在心里？",
  "只留一个词也可以。",
  "有一句没有对别人说的话吗？",
  "现在的你，更像什么天气？",
  "今天哪个瞬间最难放下？",
];

export default function InputState({ profile, onSubmit }) {
  const [text, setText] = useState("");
  const [step, setStep] = useState("write");
  const [detectedEmotion, setDetectedEmotion] = useState(null);
  const [primaryEmotion, setPrimaryEmotion] = useState(null);
  const [secondaryEmotion, setSecondaryEmotion] = useState(null);
  const [prompt] = useState(
    () => ENTRY_PROMPTS[Math.floor(Math.random() * ENTRY_PROMPTS.length)],
  );
  const hasText = text.trim().length > 0;

  function handleSubmit(event) {
    event.preventDefault();

    if (!hasText) {
      return;
    }

    const detected = detectEmotionKey(text);
    setDetectedEmotion(detected);
    setPrimaryEmotion(detected);
    setSecondaryEmotion(null);
    setStep("confirm");
  }

  function submitConfirmed() {
    onSubmit({
      text,
      detectedEmotionKey: detectedEmotion,
      emotionKey: primaryEmotion,
      secondaryEmotionKey: secondaryEmotion,
      emotionConfirmed: true,
      emotionDefinition: primaryEmotion === detectedEmotion ? "confirmed" : "corrected",
    });
  }

  function submitUnlabeled() {
    onSubmit({
      text,
      detectedEmotionKey: detectedEmotion,
      emotionKey: detectedEmotion,
      secondaryEmotionKey: null,
      emotionConfirmed: false,
      emotionDefinition: "unlabeled",
    });
  }

  return (
    <div className="state state--input">
      <LifeformStage
        image={profile.lifeformImage}
        alt="等待接住心声的情绪生命体"
        variant="near"
        showParticles={profile.showParticles}
        growthVisuals={profile.growthVisuals}
      />

      {step === "write" ? (
        <form className="input-panel" onSubmit={handleSubmit}>
          <label className="prompt-label" htmlFor="emotion-entry">{prompt}</label>
          <textarea
            id="emotion-entry"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="一句话也可以。她会轻轻接住。"
            rows={4}
          />

          <button className="quiet-button quiet-button--primary" type="submit" disabled={!hasText}>
            让她感受一下
          </button>
        </form>
      ) : (
        <section className="input-panel emotion-confirm" aria-labelledby="emotion-confirm-title">
          <p className="state-label">她感到这里有一点</p>
          <h2 id="emotion-confirm-title">{emotionData[primaryEmotion]?.label || "难以命名"}</h2>
          <p className="emotion-confirm-copy">是这样吗？你可以替自己选择，也可以不定义。</p>

          <EmotionSelector
            selectedEmotion={primaryEmotion}
            onSelectEmotion={(emotion) => {
              setPrimaryEmotion(emotion);
              if (emotion === secondaryEmotion) setSecondaryEmotion(null);
            }}
            label="选择更接近的主要感受"
          />

          <div className="secondary-emotion">
            <p>如果还有另一种感受，可以轻轻加在旁边。</p>
            <EmotionSelector
              selectedEmotion={secondaryEmotion}
              onSelectEmotion={setSecondaryEmotion}
              excludeEmotion={primaryEmotion}
              label="选择可选的伴随感受"
              allowClear
            />
          </div>

          <div className="emotion-confirm-actions">
            <button className="quiet-button quiet-button--primary" type="button" onClick={submitConfirmed}>
              就这样交给她
            </button>
            <button className="quiet-button" type="button" onClick={submitUnlabeled}>
              不定义，也交给她
            </button>
            <button className="text-button" type="button" onClick={() => setStep("write")}>
              回去改一改
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

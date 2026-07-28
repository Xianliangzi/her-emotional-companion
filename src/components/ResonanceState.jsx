import React from "react";
import LifeformStage from "./LifeformStage.jsx";

export default function ResonanceState({ text, emotionLabel }) {
  return (
    <div className="state state--resonance">
      <LifeformStage
        image="/assets/lifeform/lifeform_resonating.png"
        alt="正在共振的 AI 生命体"
        variant="resonating"
        showParticles
      />

      <section className="resonance-copy" aria-live="polite">
        {text ? <p className="echo-text">“{text}”</p> : <p className="echo-text">{emotionLabel}</p>}
        <p>她正在接住你说的话。</p>
      </section>
    </div>
  );
}

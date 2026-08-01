import React from "react";
import LifeformStage from "./LifeformStage.jsx";

export default function ResonanceState({ memory }) {
  return (
    <div className="state state--resonance">
      <LifeformStage
        image="/assets/lifeform/lifeform_resonating.png"
        alt="正在接住心声的情绪生命体"
        variant="resonating"
        showParticles
      />

      <section className="resonance-copy" aria-live="polite">
        {memory?.text ? (
          <p className="echo-text">“{memory.text}”</p>
        ) : (
          <p className="echo-text">心声正在落下。</p>
        )}
        <p>她正在把这一刻变成记忆。</p>
      </section>
    </div>
  );
}

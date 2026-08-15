import React from "react";
import LifeformStage from "./LifeformStage.jsx";

export default function ResonanceState({ memory }) {
  return (
    <div className="state state--resonance">
      <LifeformStage
        image={memory?.reactionAsset}
        fallbackImage="/assets/lifeform/lifeform_resonating.png"
        alt="正在接住心声的情绪生命体"
        variant="resonating"
        showParticles
        reactionCode={memory?.reactionCode}
      />

      <section className="resonance-copy" aria-live="polite">
        {memory?.text ? (
          <p className="echo-text">“{memory.text}”</p>
        ) : (
          <p className="echo-text">她正在等你把心声放下来。</p>
        )}
        <p>{memory?.reactionCopy || "她正在把这一句话轻轻收进记忆里。"}</p>
      </section>
    </div>
  );
}

import React, { useState } from "react";
import LifeformStage from "./LifeformStage.jsx";

export default function IntroState({ profile, presence, dailyEvent, onBegin, onOpenHistory }) {
  const [observationIndex, setObservationIndex] = useState(-1);
  const observation =
    observationIndex >= 0
      ? presence.observationLines[observationIndex % presence.observationLines.length]
      : presence.returnLine;

  function observeHer() {
    setObservationIndex((current) => current + 1);
  }

  return (
    <div className="state state--intro">
      <LifeformStage
        image={profile.lifeformImage}
        alt={`${profile.lifeformStageLabel}的情绪生命体`}
        variant={profile.lifeformVariant}
        showParticles={profile.showParticles}
        presenceVariant={presence.presenceVariant}
        growthVisuals={profile.growthVisuals}
      />

      <section className="intro-copy status-copy" aria-labelledby="intro-title">
        <p className="state-label">{presence.label}</p>
        <p id="intro-title" className="intro-title">
          {presence.title}
        </p>
        <p className="intro-subtitle" aria-live="polite">{observation}</p>

        <p className="relationship-note">
          {profile.stageLabel} · {profile.stageDescription}
          {profile.totalMemories > 0 && ` 她记得 ${profile.totalMemories} 个时刻。`}
        </p>

        {dailyEvent && (
          <p className="autonomous-event" role="status">
            {dailyEvent.text}
          </p>
        )}

        <div className="status-actions">
          <button className="quiet-button quiet-button--primary" type="button" onClick={onBegin}>
            靠近她
          </button>
          <button className="quiet-button" type="button" onClick={observeHer}>
            安静看看
          </button>
          <button
            className="quiet-button"
            type="button"
            onClick={onOpenHistory}
            disabled={profile.totalMemories === 0}
          >
            翻开记忆
          </button>
        </div>
      </section>
    </div>
  );
}

import React from "react";
import LifeformStage from "./LifeformStage.jsx";

export default function IntroState({ profile, onBegin, onOpenHistory }) {
  return (
    <div className="state state--intro">
      <LifeformStage
        image={profile.lifeformImage}
        alt={`${profile.lifeformStageLabel}的情绪生命体`}
        variant={profile.lifeformVariant}
        showParticles={profile.showParticles}
      />

      <section className="intro-copy status-copy" aria-labelledby="intro-title">
        <p className="state-label">{profile.lifeformStageLabel}</p>
        <p id="intro-title" className="intro-title">
          把今天的一点心声交给她。
        </p>
        <p className="intro-subtitle">{profile.stageDescription}</p>

        <div className="closeness-panel" aria-label="亲近度">
          <div className="closeness-row">
            <span>亲近度</span>
            <strong>{profile.closeness}%</strong>
          </div>
          <div className="closeness-track" aria-hidden="true">
            <span style={{ width: `${profile.closeness}%` }} />
          </div>
        </div>

        <dl className="status-metrics" aria-label="生命体状态">
          <div>
            <dt>阶段</dt>
            <dd>{profile.stageLabel}</dd>
          </div>
          <div>
            <dt>记忆</dt>
            <dd>{profile.totalMemories}</dd>
          </div>
          <div>
            <dt>连续</dt>
            <dd>{profile.streakDays} 天</dd>
          </div>
        </dl>

        <p className="recent-status">{profile.recentStatus}</p>

        <div className="status-actions">
          <button className="quiet-button quiet-button--primary" type="button" onClick={onBegin}>
            投放心声
          </button>
          <button
            className="quiet-button"
            type="button"
            onClick={onOpenHistory}
            disabled={profile.totalMemories === 0}
          >
            查看记忆
          </button>
        </div>
      </section>
    </div>
  );
}

import React from "react";
import LifeformStage from "./LifeformStage.jsx";

export default function IntroState({ onBegin }) {
  return (
    <div className="state state--intro">
      <LifeformStage
        image="/assets/lifeform/lifeform_idle.png"
        alt="待机状态的 AI 生命体"
        variant="distant"
      />

      <section className="intro-copy" aria-labelledby="intro-title">
        <p id="intro-title" className="intro-title">
          这里没有什么需要你完成。
        </p>
        <p className="intro-subtitle">只是告诉她，今天的你怎么样。</p>
        <button className="quiet-button" type="button" onClick={onBegin}>
          靠近她
        </button>
      </section>
    </div>
  );
}

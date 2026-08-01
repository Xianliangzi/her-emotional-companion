import React, { useState } from "react";
import LifeformStage from "./LifeformStage.jsx";

export default function InputState({ profile, onSubmit }) {
  const [text, setText] = useState("");
  const hasText = text.trim().length > 0;

  function handleSubmit(event) {
    event.preventDefault();

    if (!hasText) {
      return;
    }

    onSubmit({ text });
  }

  return (
    <div className="state state--input">
      <LifeformStage
        image={profile.lifeformImage}
        alt="等待接住心声的情绪生命体"
        variant="near"
        showParticles={profile.showParticles}
      />

      <form className="input-panel" onSubmit={handleSubmit}>
        <label className="prompt-label" htmlFor="emotion-entry">
          把这一刻的心声放在这里。
        </label>
        <textarea
          id="emotion-entry"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="一句话也可以。她会轻轻接住。"
          rows={4}
        />

        <button
          className="quiet-button quiet-button--primary"
          type="submit"
          disabled={!hasText}
        >
          交给她
        </button>
      </form>
    </div>
  );
}

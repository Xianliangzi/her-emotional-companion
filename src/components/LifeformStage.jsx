import React from "react";

export default function LifeformStage({
  image,
  alt,
  variant = "idle",
  showParticles = false,
  missingPath,
}) {
  return (
    <section className={`lifeform-stage lifeform-stage--${variant}`} aria-label={alt}>
      {showParticles && (
        <div className="particles" aria-hidden="true">
          {Array.from({ length: 14 }).map((_, index) => (
            <span key={index} style={{ "--i": index }} />
          ))}
        </div>
      )}

      <div className="lifeform-glow" aria-hidden="true" />

      {image ? (
        <img className="lifeform-image" src={image} alt={alt} draggable="false" />
      ) : (
        <div className="lifeform-placeholder" role="img" aria-label={alt}>
          <span>素材待替换</span>
          {missingPath && <small>{missingPath}</small>}
        </div>
      )}
    </section>
  );
}

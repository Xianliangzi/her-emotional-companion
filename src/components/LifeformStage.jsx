import React, { useEffect, useState } from "react";

export default function LifeformStage({
  image,
  alt,
  variant = "idle",
  showParticles = false,
  missingPath,
  presenceVariant,
  reactionCode,
  fallbackImage,
  growthVisuals,
}) {
  const [displayImage, setDisplayImage] = useState(image);

  useEffect(() => {
    setDisplayImage(image);
  }, [image]);

  return (
    <section
      className={`lifeform-stage lifeform-stage--${variant} ${
        presenceVariant ? `lifeform-presence--${presenceVariant}` : ""
      } ${reactionCode ? `lifeform-reaction--${reactionCode}` : ""} ${
        growthVisuals?.immediateClass || ""
      }`}
      aria-label={alt}
      data-reaction={reactionCode || undefined}
      style={growthVisuals?.style}
    >
      {(showParticles || growthVisuals?.showParticles) && (
        <div className="particles" aria-hidden="true">
          {Array.from({ length: growthVisuals?.particleCount || 14 }).map((_, index) => (
            <span key={index} style={{ "--i": index }} />
          ))}
        </div>
      )}

      <div className="lifeform-glow" aria-hidden="true" />

      {displayImage ? (
        <img
          className="lifeform-image"
          src={displayImage}
          alt={alt}
          draggable="false"
          onError={() => {
            if (fallbackImage && displayImage !== fallbackImage) {
              setDisplayImage(fallbackImage);
            } else {
              setDisplayImage(null);
            }
          }}
        />
      ) : (
        <div className="lifeform-placeholder" role="img" aria-label={alt}>
          <span>素材待替换</span>
          {missingPath && <small>{missingPath}</small>}
        </div>
      )}
    </section>
  );
}

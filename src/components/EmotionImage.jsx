import React from "react";

export default function EmotionImage({ src, title }) {
  return (
    <figure className="emotion-image">
      <img src={src} alt={`今日情绪空间：${title}`} draggable="false" />
      <figcaption>《{title}》</figcaption>
    </figure>
  );
}

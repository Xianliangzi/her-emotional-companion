export async function requestEmotionImage(memory) {
  const response = await fetch("/api/generate-emotion-image", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      prompt: memory.imagePrompt,
      referenceImage: memory.referenceImage,
      emotionKey: memory.emotionKey,
      text: memory.text,
    }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "图片生成失败。");
  }

  return data;
}

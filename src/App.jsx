import React, { useEffect, useState } from "react";
import IntroState from "./components/IntroState.jsx";
import InputState from "./components/InputState.jsx";
import ResonanceState from "./components/ResonanceState.jsx";
import ResultState from "./components/ResultState.jsx";
import HistoryState from "./components/HistoryState.jsx";
import { DEFAULT_EMOTION, emotionData } from "./data/emotionData.js";

const RESONANCE_DURATION = 2600;
const MEMORY_STORAGE_KEY = "her-emotion-memories";

function loadMemories() {
  try {
    const rawMemories = window.localStorage.getItem(MEMORY_STORAGE_KEY);
    const parsedMemories = rawMemories ? JSON.parse(rawMemories) : [];

    return Array.isArray(parsedMemories) ? parsedMemories : [];
  } catch {
    return [];
  }
}

function createMemory({ text, emotionKey, emotion }) {
  const createdAt = new Date().toISOString();

  return {
    id: `${createdAt}-${Math.random().toString(16).slice(2)}`,
    createdAt,
    emotionKey,
    emotionLabel: emotion.label,
    responseTitle: emotion.responseTitle,
    responseText: emotion.responseText,
    text,
  };
}

export default function App() {
  const [screen, setScreen] = useState("intro");
  const [selectedEmotion, setSelectedEmotion] = useState(DEFAULT_EMOTION);
  const [entry, setEntry] = useState("");
  const [memories, setMemories] = useState(loadMemories);
  const [returnScreen, setReturnScreen] = useState("intro");

  useEffect(() => {
    if (screen !== "resonance") {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setScreen("result");
    }, RESONANCE_DURATION);

    return () => window.clearTimeout(timer);
  }, [screen]);

  useEffect(() => {
    try {
      window.localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(memories));
    } catch {
      // If storage is unavailable, the session still works without persistence.
    }
  }, [memories]);

  const emotion = emotionData[selectedEmotion];

  function beginResonance({ text, emotionKey }) {
    const trimmedText = text.trim();
    const nextEmotion = emotionData[emotionKey];

    setEntry(trimmedText);
    setSelectedEmotion(emotionKey);
    setMemories((currentMemories) => [
      createMemory({ text: trimmedText, emotionKey, emotion: nextEmotion }),
      ...currentMemories,
    ]);
    setScreen("resonance");
  }

  function reset() {
    setEntry("");
    setSelectedEmotion(DEFAULT_EMOTION);
    setScreen("input");
  }

  function openHistory() {
    setReturnScreen(screen === "history" ? returnScreen : screen);
    setScreen("history");
  }

  function closeHistory() {
    setScreen(returnScreen);
  }

  function deleteMemory(memoryId) {
    setMemories((currentMemories) =>
      currentMemories.filter((memory) => memory.id !== memoryId),
    );
  }

  function clearMemories() {
    if (memories.length === 0) {
      return;
    }

    if (window.confirm("确定要删除全部情绪记忆吗？")) {
      setMemories([]);
    }
  }

  return (
    <main className={`void-shell void-shell--${screen}`}>
      <div className="ambient ambient--first" />
      <div className="ambient ambient--second" />
      <div className="horizon" />

      <a className="brand" href="/" aria-label="her.">
        her.
      </a>

      <button
        className="memory-nav"
        type="button"
        onClick={openHistory}
        aria-pressed={screen === "history"}
      >
        记忆
        {memories.length > 0 && <span>{memories.length}</span>}
      </button>

      {screen === "intro" && <IntroState onBegin={() => setScreen("input")} />}

      {screen === "input" && (
        <InputState
          selectedEmotion={selectedEmotion}
          onSelectEmotion={setSelectedEmotion}
          onSubmit={beginResonance}
        />
      )}

      {screen === "resonance" && (
        <ResonanceState text={entry} emotionLabel={emotion.label} />
      )}

      {screen === "result" && (
        <ResultState emotion={emotion} userText={entry} onReset={reset} />
      )}

      {screen === "history" && (
        <HistoryState
          memories={memories}
          onBack={closeHistory}
          onDeleteMemory={deleteMemory}
          onClearMemories={clearMemories}
        />
      )}
    </main>
  );
}

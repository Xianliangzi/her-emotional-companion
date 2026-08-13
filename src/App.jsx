import React, { useEffect, useMemo, useState } from "react";
import AuthGate from "./components/AuthGate.jsx";
import HistoryState from "./components/HistoryState.jsx";
import IntroState from "./components/IntroState.jsx";
import InputState from "./components/InputState.jsx";
import ResonanceState from "./components/ResonanceState.jsx";
import ResultState from "./components/ResultState.jsx";
import CloudBaseSetupState from "./components/CloudBaseSetupState.jsx";
import {
  buildLifeformProfile,
  createMemory,
  detectEmotionKey,
  normalizeMemory,
} from "./utils/memoryEngine.js";
import { requestEmotionImage } from "./utils/imageGenerationClient.js";
import { auth, db, isCloudBaseConfigured } from "./lib/cloudbaseClient.js";
import {
  clearUserMemories,
  deleteUserMemory,
  fetchUserMemories,
  saveUserMemory,
  updateUserMemory,
} from "./utils/cloudbaseMemoryStore.js";

const RESONANCE_DURATION = 2600;

function AuthLoadingState() {
  return (
    <main className="void-shell void-shell--auth">
      <div className="ambient ambient--first" />
      <div className="ambient ambient--second" />
      <div className="horizon" />
      <a className="brand" href="/" aria-label="her.">
        her.
      </a>
      <section className="auth-panel" aria-live="polite">
        <p className="state-label">正在唤回入口</p>
        <h1>她正在确认这是谁的记忆。</h1>
      </section>
    </main>
  );
}

export default function App() {
  const [screen, setScreen] = useState("intro");
  const [currentUser, setCurrentUser] = useState(null);
  const [authReady, setAuthReady] = useState(!isCloudBaseConfigured);
  const [memories, setMemories] = useState([]);
  const [memoryLoading, setMemoryLoading] = useState(false);
  const [currentMemory, setCurrentMemory] = useState(null);
  const [returnScreen, setReturnScreen] = useState("intro");
  const profile = useMemo(() => buildLifeformProfile(memories), [memories]);

  useEffect(() => {
    if (!auth) {
      return undefined;
    }

    let active = true;

    // Check existing session (v3 API)
    auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) {
          return;
        }

        if (!error && data?.session) {
          setCurrentUser(data.session.user);
        }
      })
      .finally(() => {
        if (active) {
          setAuthReady(true);
        }
      });

    // Listen for auth state changes (v3 API)
    const { data: subData } = auth.onAuthStateChange((event, session) => {
      if (!active) {
        return;
      }

      if (session) {
        setCurrentUser(session.user);
      } else {
        setCurrentUser(null);
        setMemories([]);
        setCurrentMemory(null);
        setScreen("intro");
      }
    });

    return () => {
      active = false;
      subData?.subscription?.unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    const uid = currentUser?.id;

    if (!db || !uid) {
      return undefined;
    }

    let active = true;

    setMemoryLoading(true);

    fetchUserMemories(db, uid)
      .then((loadedMemories) => {
        if (!active) {
          return;
        }

        setMemories(loadedMemories);
      })
      .catch(() => {
        if (!active) {
          return;
        }

        setMemories([]);
      })
      .finally(() => {
        if (active) {
          setMemoryLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [currentUser?.id]);

  useEffect(() => {
    if (screen !== "resonance") {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setScreen("result");
    }, RESONANCE_DURATION);

    return () => window.clearTimeout(timer);
  }, [screen]);

  async function beginResonance({ text }) {
    const trimmedText = text.trim();

    if (!trimmedText || !db || !currentUser?.id) {
      return;
    }

    const emotionKey = detectEmotionKey(trimmedText);
    const memory = createMemory({
      text: trimmedText,
      emotionKey,
      profile,
    });

    setCurrentMemory(memory);
    setMemories((currentMemories) => [memory, ...currentMemories]);
    setScreen("resonance");

    try {
      await saveUserMemory(db, currentUser.id, memory);
    } catch {
      // If remote storage fails, keep the local session alive for now.
    }

    try {
      const result = await requestEmotionImage(memory);

      if (result?.generatedImage) {
        const updatedMemory = normalizeMemory({
          ...memory,
          generatedImage: result.generatedImage,
          imageGenerationStatus: "ready",
        });

        setCurrentMemory(updatedMemory);
        setMemories((currentMemories) =>
          currentMemories.map((item) =>
            item.id === memory.id ? updatedMemory : item,
          ),
        );

        try {
          await updateUserMemory(db, currentUser.id, updatedMemory);
        } catch {
          // The page still keeps the generated image locally.
        }
      } else if (result?.disabled) {
        const updatedMemory = normalizeMemory({
          ...memory,
          imageGenerationStatus: "legacy",
        });

        setCurrentMemory(updatedMemory);
        setMemories((currentMemories) =>
          currentMemories.map((item) =>
            item.id === memory.id ? updatedMemory : item,
          ),
        );
      }
    } catch {
      const updatedMemory = normalizeMemory({
        ...memory,
        imageGenerationStatus: "fallback",
      });

      setCurrentMemory(updatedMemory);
      setMemories((currentMemories) =>
        currentMemories.map((item) => (item.id === memory.id ? updatedMemory : item)),
      );

      try {
        await updateUserMemory(db, currentUser.id, updatedMemory);
      } catch {
        // Remote persistence can catch up next time.
      }
    }
  }

  function reset() {
    setScreen("input");
  }

  function backHome() {
    setScreen("intro");
  }

  function openHistory() {
    setReturnScreen(screen === "history" ? returnScreen : screen);
    setScreen("history");
  }

  function closeHistory() {
    setScreen(returnScreen);
  }

  async function removeMemory(memoryId) {
    setMemories((currentMemories) =>
      currentMemories.filter((memory) => memory.id !== memoryId),
    );

    if (db && currentUser?.id) {
      try {
        await deleteUserMemory(db, currentUser.id, memoryId);
      } catch {
        // Local state already reflects the user's intent.
      }
    }
  }

  async function removeAllMemories() {
    if (memories.length === 0) {
      return;
    }

    if (!window.confirm("确定要删除全部情绪记忆吗？")) {
      return;
    }

    setMemories([]);

    if (db && currentUser?.id) {
      try {
        await clearUserMemories(db, currentUser.id);
      } catch {
        // Local state already reflects the user's intent.
      }
    }
  }

  async function signOut() {
    if (!auth) {
      return;
    }

    await auth.signOut();
    // onAuthStateChange will handle state cleanup
  }

  if (!isCloudBaseConfigured) {
    return <CloudBaseSetupState />;
  }

  if (!authReady) {
    return <AuthLoadingState />;
  }

  if (!currentUser) {
    return <AuthGate />;
  }

  if (memoryLoading && memories.length === 0) {
    return <AuthLoadingState />;
  }

  return (
    <main className={`void-shell void-shell--${screen}`}>
      <div className="ambient ambient--first" />
      <div className="ambient ambient--second" />
      <div className="horizon" />

      <a className="brand" href="/" aria-label="her.">
        her.
      </a>

      <div className="account-row">
        <button className="account-nav" type="button" onClick={signOut}>
          {currentUser.email || "已登录"}
        </button>
      </div>

      <button
        className="memory-nav"
        type="button"
        onClick={openHistory}
        aria-pressed={screen === "history"}
      >
        记忆
        {memories.length > 0 && <span>{memories.length}</span>}
      </button>

      {screen === "intro" && (
        <IntroState
          profile={profile}
          onBegin={() => setScreen("input")}
          onOpenHistory={openHistory}
        />
      )}

      {screen === "input" && <InputState profile={profile} onSubmit={beginResonance} />}

      {screen === "resonance" && <ResonanceState memory={currentMemory} />}

      {screen === "result" && (
        <ResultState
          memory={currentMemory}
          onReset={reset}
          onBackHome={backHome}
        />
      )}

      {screen === "history" && (
        <HistoryState
          memories={memories}
          onBack={closeHistory}
          onDeleteMemory={removeMemory}
          onClearMemories={removeAllMemories}
        />
      )}
    </main>
  );
}

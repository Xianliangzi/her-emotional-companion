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
import { buildPresenceState } from "./utils/presenceEngine.js";
import { auth, db, isCloudBaseConfigured } from "./lib/cloudbaseClient.js";
import {
  clearUserMemories,
  deleteUserMemory,
  deleteUserMemories,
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
  const [memoryLoadError, setMemoryLoadError] = useState("");
  const [memoryLoadAttempt, setMemoryLoadAttempt] = useState(0);
  const [currentMemory, setCurrentMemory] = useState(null);
  const [returnScreen, setReturnScreen] = useState("intro");
  const [lastVisitAt, setLastVisitAt] = useState(null);
  const [dailyEvent, setDailyEvent] = useState(null);
  const [imageGenerationEnabled, setImageGenerationEnabled] = useState(true);
  const profile = useMemo(() => buildLifeformProfile(memories), [memories]);
  const presence = useMemo(
    () => buildPresenceState({ profile, lastVisitAt }),
    [lastVisitAt, profile],
  );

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
    if (!uid) return;
    setImageGenerationEnabled(window.localStorage.getItem(`her:image-generation:${uid}`) !== "off");
  }, [currentUser?.id]);

  useEffect(() => {
    const uid = currentUser?.id;

    if (!uid) {
      setLastVisitAt(null);
      return undefined;
    }

    const storageKey = `her:last-visit:${uid}`;
    const previousVisit = window.localStorage.getItem(storageKey);
    const markVisit = () => window.localStorage.setItem(storageKey, new Date().toISOString());

    setLastVisitAt(previousVisit);
    markVisit();

    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        markVisit();
      }
    }

    window.addEventListener("pagehide", markVisit);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      markVisit();
      window.removeEventListener("pagehide", markVisit);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [currentUser?.id]);

  useEffect(() => {
    const uid = currentUser?.id;
    const event = profile.autonomousEvent;

    if (!uid || !event) {
      setDailyEvent(null);
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const storageKey = `her:last-autonomous-event:${uid}`;
    if (window.localStorage.getItem(storageKey) === today) {
      setDailyEvent(null);
      return;
    }

    setDailyEvent(event);
    window.localStorage.setItem(storageKey, today);
  }, [currentUser?.id, profile.autonomousEvent?.id]);

  useEffect(() => {
    const uid = currentUser?.id;

    if (!db || !uid) {
      return undefined;
    }

    let active = true;

    setMemoryLoading(true);
    setMemoryLoadError("");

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
        setMemoryLoadError("她暂时没能取回你的记忆，请检查网络后再试一次。");
      })
      .finally(() => {
        if (active) {
          setMemoryLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [currentUser?.id, memoryLoadAttempt]);

  function patchMemory(memoryId, changes) {
    setCurrentMemory((current) =>
      current?.id === memoryId ? normalizeMemory({ ...current, ...changes }) : current,
    );
    setMemories((currentMemories) =>
      currentMemories.map((item) =>
        item.id === memoryId ? normalizeMemory({ ...item, ...changes }) : item,
      ),
    );
  }

  useEffect(() => {
    if (screen !== "resonance") {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setScreen("result");
    }, RESONANCE_DURATION);

    return () => window.clearTimeout(timer);
  }, [screen]);

  async function beginResonance({
    text,
    detectedEmotionKey,
    emotionKey,
    secondaryEmotionKey,
    emotionConfirmed,
    emotionDefinition,
  }) {
    const trimmedText = text.trim();

    if (!trimmedText || !db || !currentUser?.id) {
      return;
    }

    const resolvedEmotionKey = emotionKey || detectEmotionKey(trimmedText);
    const memory = createMemory({
      text: trimmedText,
      emotionKey: resolvedEmotionKey,
      detectedEmotionKey: detectedEmotionKey || resolvedEmotionKey,
      secondaryEmotionKey,
      emotionConfirmed,
      emotionDefinition,
      profile,
    });

    setCurrentMemory(memory);
    setMemories((currentMemories) => [memory, ...currentMemories]);
    setScreen("resonance");

    let persistenceStatus = "pending";

    if (!imageGenerationEnabled) {
      const updatedMemory = normalizeMemory({
        ...memory,
        imageGenerationStatus: "disabled",
        persistenceStatus,
      });
      patchMemory(memory.id, { imageGenerationStatus: "disabled" });
      if (persistenceStatus === "saved") {
        try {
          await updateUserMemory(db, currentUser.id, updatedMemory);
        } catch {
          // The heart-voice itself is already saved; this preference remains local.
        }
      }
      return;
    }

    try {
      await saveUserMemory(db, currentUser.id, memory);
      persistenceStatus = "saved";
      patchMemory(memory.id, { persistenceStatus });
    } catch {
      persistenceStatus = "failed";
      patchMemory(memory.id, { persistenceStatus });
    }

    try {
      const result = await requestEmotionImage(memory);

      if (result?.generatedImage) {
        const updatedMemory = normalizeMemory({
          ...memory,
          generatedImage: result.generatedImage,
          imageGenerationStatus: "ready",
          persistenceStatus,
        });

        setCurrentMemory(updatedMemory);
        setMemories((currentMemories) =>
          currentMemories.map((item) =>
            item.id === memory.id ? updatedMemory : item,
          ),
        );

        if (persistenceStatus === "saved") {
          try {
            await updateUserMemory(db, currentUser.id, updatedMemory);
          } catch {
            // The base memory is saved; generated image can fall back locally.
          }
        }
      } else if (result?.disabled) {
        const updatedMemory = normalizeMemory({
          ...memory,
          imageGenerationStatus: "legacy",
          persistenceStatus,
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
        persistenceStatus,
      });

      setCurrentMemory(updatedMemory);
      setMemories((currentMemories) =>
        currentMemories.map((item) => (item.id === memory.id ? updatedMemory : item)),
      );

      if (persistenceStatus === "saved") {
        try {
          await updateUserMemory(db, currentUser.id, updatedMemory);
        } catch {
          // The base memory is saved; generated image can fall back locally.
        }
      }
    }
  }

  async function retrySaveCurrentMemory() {
    if (!currentMemory || !db || !currentUser?.id) {
      return;
    }

    patchMemory(currentMemory.id, { persistenceStatus: "pending" });

    try {
      await saveUserMemory(db, currentUser.id, currentMemory);
      patchMemory(currentMemory.id, { persistenceStatus: "saved" });
    } catch {
      patchMemory(currentMemory.id, { persistenceStatus: "failed" });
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
    const removedMemory = memories.find((memory) => memory.id === memoryId);
    setMemories((currentMemories) =>
      currentMemories.filter((memory) => memory.id !== memoryId),
    );

    if (db && currentUser?.id) {
      try {
        await deleteUserMemory(db, currentUser.id, memoryId);
      } catch {
        if (removedMemory) {
          setMemories((currentMemories) =>
            [removedMemory, ...currentMemories].sort(
              (first, second) =>
                new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime(),
            ),
          );
        }
        setMemoryLoadError("这条记忆暂时没能删除，已经替你放回时间轴。");
      }
    }
  }

  async function toggleImportantMemory(memoryId) {
    const existingMemory = memories.find((memory) => memory.id === memoryId);

    if (!existingMemory || !db || !currentUser?.id) {
      return;
    }

    const updatedMemory = normalizeMemory({
      ...existingMemory,
      isImportant: !existingMemory.isImportant,
    });
    patchMemory(memoryId, { isImportant: updatedMemory.isImportant });

    try {
      await updateUserMemory(db, currentUser.id, updatedMemory);
    } catch {
      patchMemory(memoryId, { isImportant: existingMemory.isImportant });
      setMemoryLoadError("这枚印记暂时没能保存，原来的状态已经恢复。");
    }
  }

  async function removeSelectedMemories(memoryIds) {
    if (!memoryIds.length || !window.confirm(`确定让她遗忘选中的 ${memoryIds.length} 条记忆吗？`)) return;
    const previousMemories = memories;
    setMemories((current) => current.filter((memory) => !memoryIds.includes(memory.id)));
    try {
      await deleteUserMemories(db, currentUser.id, memoryIds);
    } catch {
      setMemories(previousMemories);
      setMemoryLoadError("选中的记忆暂时没能删除，原有内容已经恢复。");
    }
  }

  function changeImageGeneration(enabled) {
    setImageGenerationEnabled(enabled);
    window.localStorage.setItem(`her:image-generation:${currentUser.id}`, enabled ? "on" : "off");
  }

  async function removeAllMemories() {
    if (memories.length === 0) {
      return;
    }

    if (!window.confirm("确定要删除全部情绪记忆吗？")) {
      return;
    }

    const previousMemories = memories;
    setMemories([]);

    if (db && currentUser?.id) {
      try {
        await clearUserMemories(db, currentUser.id);
      } catch {
        setMemories(previousMemories);
        setMemoryLoadError("记忆暂时没能清空，原有内容已经恢复。");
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

      {memoryLoadError && (
        <div className="app-notice" role="alert">
          <span>{memoryLoadError}</span>
          <button type="button" onClick={() => setMemoryLoadAttempt((value) => value + 1)}>
            重试
          </button>
        </div>
      )}

      {screen === "intro" && (
        <IntroState
          profile={profile}
          presence={presence}
          dailyEvent={dailyEvent}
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
          onRetrySave={retrySaveCurrentMemory}
        />
      )}

      {screen === "history" && (
        <HistoryState
          memories={memories}
          marks={profile.memoryMarks}
          connections={profile.memoryConnections}
          profile={profile}
          imageGenerationEnabled={imageGenerationEnabled}
          onBack={closeHistory}
          onDeleteMemory={removeMemory}
          onClearMemories={removeAllMemories}
          onToggleImportant={toggleImportantMemory}
          onDeleteSelected={removeSelectedMemories}
          onImageGenerationChange={changeImageGeneration}
        />
      )}
    </main>
  );
}

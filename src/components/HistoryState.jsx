import React, { useMemo, useState } from "react";
import { emotionOptions } from "../data/emotionData.js";
import { buildJournalReviews, createJournalExport, groupMemoriesByDay, localDateKey } from "../utils/journalEngine.js";

function getEmotionLabel(key) {
  return emotionOptions.find((emotion) => emotion.key === key)?.label || "";
}

function formatTime(value, withTime = true) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "时间未知";
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric", month: "2-digit", day: "2-digit",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function downloadJournal(memories, profile) {
  const data = createJournalExport(memories, profile);
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `her-journal-${localDateKey(new Date())}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function ReviewCard({ review }) {
  if (!review.count) return <article className="review-card"><strong>{review.label}</strong><p>还没有留下心声。</p></article>;
  return (
    <article className="review-card">
      <strong>{review.label}</strong>
      <p>你留下了 {review.count} 段心声，分布在 {review.activeDays} 天。</p>
      {review.leadingEmotion && <p>出现较多的是“{review.leadingEmotion.label}”（{review.leadingEmotion.count} 次）。这只是记录统计，不代表对你的判断。</p>}
      {review.importantCount > 0 && <p>其中 {review.importantCount} 段被你留成了印记。</p>}
    </article>
  );
}

export default function HistoryState({
  memories, marks = [], connections = {}, profile, imageGenerationEnabled,
  onBack, onDeleteMemory, onClearMemories, onToggleImportant, onDeleteSelected,
  onImageGenerationChange,
}) {
  const [view, setView] = useState("timeline");
  const [query, setQuery] = useState("");
  const [emotionFilter, setEmotionFilter] = useState("all");
  const [importantOnly, setImportantOnly] = useState(false);
  const [selectedMarkId, setSelectedMarkId] = useState(null);
  const [selectedDay, setSelectedDay] = useState("");
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());
  const [detailMemory, setDetailMemory] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const selectedMark = marks.find((mark) => mark.id === selectedMarkId) || null;
  const grouped = useMemo(() => groupMemoriesByDay(memories), [memories]);
  const reviews = useMemo(() => buildJournalReviews(memories), [memories]);

  const filteredMemories = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return memories.filter((memory) => {
      const text = `${memory.text || ""} ${memory.emotionLabel || ""} ${memory.responseTitle || ""} ${memory.responseText || ""}`.toLowerCase();
      return (emotionFilter === "all" || memory.emotionKey === emotionFilter)
        && (!importantOnly || memory.isImportant)
        && (!selectedMark || selectedMark.memoryIds.includes(memory.id))
        && (!selectedDay || localDateKey(memory.createdAt) === selectedDay)
        && (!normalizedQuery || text.includes(normalizedQuery));
    });
  }, [emotionFilter, importantOnly, memories, query, selectedDay, selectedMark]);

  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const leading = new Date(year, month, 1).getDay();
    const count = new Date(year, month + 1, 0).getDate();
    return [...Array(leading).fill(null), ...Array.from({ length: count }, (_, index) => new Date(year, month, index + 1))];
  }, [calendarMonth]);

  function toggleSelection(id) {
    setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  function forgetSelected() {
    onDeleteSelected(selectedIds);
    setSelectedIds([]);
  }

  return (
    <div className="state state--history">
      <section className="history-panel" aria-labelledby="history-title">
        <div className="history-header"><div><p className="state-label">她记得这些时刻</p><h1 id="history-title">心声日记</h1></div><button className="quiet-button" type="button" onClick={onBack}>返回</button></div>

        <nav className="journal-tabs" aria-label="日记视图">
          {[['timeline','时间轴'],['calendar','日历'],['review','回望'],['privacy','数据与隐私']].map(([key,label]) => <button key={key} type="button" className={view === key ? "is-active" : ""} onClick={() => setView(key)}>{label}</button>)}
        </nav>

        {view === "review" && <section className="review-grid" aria-label="阶段回望"><ReviewCard review={reviews.week} /><ReviewCard review={reviews.month} /><article className="review-card"><strong>她的成长</strong><p>现在处于“{profile.stageLabel}”，共同经历了 {profile.uniqueDays} 个有心声的日子。</p><p>光与空间的长期变化来自这些记录，不对情绪作好坏评分。</p></article></section>}

        {view === "privacy" && <section className="privacy-panel"><h2>你的数据怎样被使用</h2><p>心声保存在当前账号对应的 CloudBase 记忆集合中，用于生成回应、成长状态、印记和回望。</p><p>开启图片生成后，当前心声及情绪提示会发送给项目配置的图片生成接口；关闭后，新记录不会请求该接口，已有图片不会自动删除。</p><label className="privacy-toggle"><input type="checkbox" checked={imageGenerationEnabled} onChange={(event) => onImageGenerationChange(event.target.checked)} /><span>允许为新的心声生成图片</span></label><div className="privacy-actions"><button className="quiet-button" type="button" onClick={() => downloadJournal(memories, profile)} disabled={!memories.length}>导出我的日记</button><button className="quiet-button danger-button" type="button" onClick={onClearMemories} disabled={!memories.length}>清空全部记忆</button></div><small>导出为 JSON，包含文字、情绪、回应、成长快照和图片地址。文件只会下载到你的设备。</small></section>}

        {view === "calendar" && <section className="journal-calendar"><header><button type="button" onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}>上个月</button><strong>{monthKey(calendarMonth)}</strong><button type="button" onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}>下个月</button></header><div className="calendar-weekdays">{["日","一","二","三","四","五","六"].map(day => <span key={day}>{day}</span>)}</div><div className="calendar-grid">{calendarDays.map((date, index) => { if (!date) return <span key={`empty-${index}`} />; const key = localDateKey(date); const count = grouped[key]?.length || 0; return <button key={key} type="button" className={`${count ? "has-memory" : ""} ${selectedDay === key ? "is-selected" : ""}`} onClick={() => setSelectedDay(selectedDay === key ? "" : key)}><span>{date.getDate()}</span>{count > 0 && <small>{count} 段</small>}</button>; })}</div></section>}

        {(view === "timeline" || view === "calendar") && <>
          {marks.length > 0 && <section className="memory-marks" aria-label="记忆印记"><div className="memory-marks-heading"><span>她留下的印记</span>{(selectedMark || selectedDay) && <button type="button" onClick={() => { setSelectedMarkId(null); setSelectedDay(""); }}>查看全部</button>}</div><div className="memory-mark-list">{marks.map(mark => <button key={mark.id} className={mark.id === selectedMarkId ? "is-selected" : ""} type="button" onClick={() => setSelectedMarkId(mark.id === selectedMarkId ? null : mark.id)}><strong>{mark.title}</strong><span>{mark.description}</span></button>)}</div></section>}
          <div className="history-tools"><label className="history-search"><span>查询</span><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索心声与她的回应" /></label><label className="history-filter"><span>情绪</span><select value={emotionFilter} onChange={event => setEmotionFilter(event.target.value)}><option value="all">全部</option>{emotionOptions.map(emotion => <option key={emotion.key} value={emotion.key}>{emotion.label}</option>)}</select></label><label className="important-filter"><input type="checkbox" checked={importantOnly} onChange={event => setImportantOnly(event.target.checked)} />只看印记</label></div>
          {selectedIds.length > 0 && <div className="batch-bar"><span>已选择 {selectedIds.length} 条</span><button type="button" onClick={() => setSelectedIds([])}>取消</button><button type="button" onClick={forgetSelected}>让她遗忘</button></div>}
          {filteredMemories.length ? <ol className="memory-timeline">{filteredMemories.map(memory => <li className="memory-item" key={memory.id}><div className="memory-point" /><article className="memory-content"><label className="memory-select"><input type="checkbox" checked={selectedIds.includes(memory.id)} onChange={() => toggleSelection(memory.id)} /><span>选择</span></label><div className="memory-meta"><time>{formatTime(memory.createdAt)}</time><span>{memory.emotionLabel}</span>{memory.secondaryEmotionKey && <span>还有一点{getEmotionLabel(memory.secondaryEmotionKey)}</span>}<span>{memory.lifeformStageLabel}</span></div><div className="memory-visuals">{memory.lifeformImage && <img className="memory-lifeform-thumb" src={memory.lifeformImage} alt="当时的她" />}{(memory.generatedImage || memory.emotionImage) && <img className="memory-emotion-thumb" src={memory.generatedImage || memory.emotionImage} alt={memory.emotionImageTitle} />}</div><p className="memory-title">{memory.responseTitle}</p><p className="memory-text">{memory.text || "这一次，你只留下了一个情绪。"}</p>{(connections[memory.id]?.length || 0) > 0 && <p className="memory-connection">她把这一刻和另外 {new Set(connections[memory.id].flatMap(item => item.memoryIds)).size} 段相近的声音放在了一起。</p>}<div className="memory-actions"><button type="button" onClick={() => setDetailMemory(memory)}>完整查看</button><button className={memory.isImportant ? "is-important" : ""} type="button" onClick={() => onToggleImportant(memory.id)}>{memory.isImportant ? "已留成印记" : "让她记得"}</button><button type="button" onClick={() => onDeleteMemory(memory.id)}>删除</button></div></article></li>)}</ol> : <div className="history-empty"><p>{memories.length ? "没有找到对应的记忆。" : "还没有记忆。"}</p></div>}
        </>}
      </section>

      {detailMemory && <div className="memory-dialog-backdrop" role="presentation" onMouseDown={() => setDetailMemory(null)}><article className="memory-dialog" role="dialog" aria-modal="true" aria-labelledby="memory-detail-title" onMouseDown={event => event.stopPropagation()}><button className="memory-dialog-close" type="button" onClick={() => setDetailMemory(null)}>关闭</button><p className="state-label">{formatTime(detailMemory.createdAt)}</p><h2 id="memory-detail-title">{detailMemory.responseTitle}</h2>{(detailMemory.generatedImage || detailMemory.emotionImage) && <img src={detailMemory.generatedImage || detailMemory.emotionImage} alt={detailMemory.emotionImageTitle} />}<blockquote>{detailMemory.text || "这一次，你只留下了一个情绪。"}</blockquote><p>{detailMemory.responseText}</p><dl><div><dt>当时的情绪</dt><dd>{detailMemory.emotionLabel}{detailMemory.secondaryEmotionKey ? `，还有一点${getEmotionLabel(detailMemory.secondaryEmotionKey)}` : ""}</dd></div><div><dt>她的状态</dt><dd>{detailMemory.lifeformStageLabel}</dd></div><div><dt>记忆方式</dt><dd>{detailMemory.isImportant ? "你让她长期记得" : "普通记忆"}</dd></div></dl></article></div>}
    </div>
  );
}

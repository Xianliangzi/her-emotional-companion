const HOUR_PERIODS = {
  dawn: { label: "刚刚醒来", title: "她正在慢慢认出清晨的光。" },
  day: { label: "安静待着", title: "她在自己的空间里，安静地呼吸。" },
  evening: { label: "收拢微光", title: "她把今天散落的光，一点点收回身边。" },
  night: { label: "陪你晚一点", title: "夜深了，她的动作也变得很轻。" },
};

const EMOTION_PRESENCE = {
  calm: "她还保留着上一次平静的呼吸。",
  tired: "她把周围整理得柔软了一些。",
  anxious: "她守着一小块稳定的光，没有让它散开。",
  low: "她停在离上一次心声很近的地方。",
  comforted: "她身边留出了一块可以靠近的位置。",
};

const OBSERVATION_LINES = {
  dawn: ["她刚醒来，还没有急着说话。", "晨光经过她的轮廓，停了一会儿。"],
  day: ["她知道你在这里。", "今天不说话也可以。", "她正在听这个空间里的声音。"],
  evening: ["她在整理今天留下的微光。", "有些声音，她想再替你放一会儿。"],
  night: ["她把呼吸放得更慢了一点。", "夜里不必把一切都想明白。"],
};

function getPeriod(hour) {
  if (hour >= 5 && hour < 9) return "dawn";
  if (hour >= 9 && hour < 18) return "day";
  if (hour >= 18 && hour < 23) return "evening";
  return "night";
}

function getAwayDays(lastVisitAt, now) {
  if (!lastVisitAt) return null;
  const previous = new Date(lastVisitAt).getTime();
  if (Number.isNaN(previous)) return null;
  return Math.max(0, (now.getTime() - previous) / 86400000);
}

export function buildPresenceState({ profile, lastVisitAt, now = new Date() }) {
  const period = getPeriod(now.getHours());
  const periodState = HOUR_PERIODS[period];
  const awayDays = getAwayDays(lastVisitAt, now);
  let label = periodState.label;
  let title = periodState.title;
  let returnLine = EMOTION_PRESENCE[profile.recentEmotionKey] || "她在这里。";
  let presenceVariant = period;

  if (profile.totalMemories === 0) {
    label = "第一次相遇";
    title = "她还没有完整的样子，正在等第一段心声。";
    returnLine = "不用急着认识她，从一句话开始就好。";
    presenceVariant = "first";
  } else if (awayDays >= 7) {
    label = "重新认出你";
    title = "她花了一点时间，重新认出了你的脚步。";
    returnLine = "这里还保留着你上次留下的光。回来就好，不必解释。";
    presenceVariant = "reunion";
  } else if (awayDays >= 1) {
    label = "整理旧日的光";
    title = "你不在的时候，她把上一次的声音放好了。";
    presenceVariant = "returning";
  }

  return {
    period,
    label,
    title,
    returnLine,
    presenceVariant,
    observationLines: OBSERVATION_LINES[period],
  };
}

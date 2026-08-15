const THEME_RULES = [
  { key: "work", keywords: ["工作", "上班", "开会", "老板", "同事", "项目", "加班", "面试"] },
  { key: "relationship", keywords: ["朋友", "家人", "妈妈", "爸爸", "对象", "喜欢", "关系", "吵架"] },
  { key: "loneliness", keywords: ["一个人", "孤独", "没人", "不被理解", "没有人", "想有人陪"] },
  { key: "self_doubt", keywords: ["没用", "多余", "不够好", "做不好", "失败", "讨厌自己", "不如别人"] },
  { key: "uncertainty", keywords: ["不知道", "怎么办", "未来", "选择", "犹豫", "来不及", "不确定"] },
  { key: "body", keywords: ["睡不着", "失眠", "头疼", "胃疼", "心慌", "没力气", "呼吸"] },
];

const THEME_LINES = {
  work: "今天发生的那些事，不必现在就全部理顺。",
  relationship: "关于那个人和那段关系，你可以先不急着得出答案。",
  loneliness: "至少这一刻，这句话不用独自留在你心里。",
  self_doubt: "她不会用这一刻的困难，替你定义全部的自己。",
  uncertainty: "还没有答案的部分，也可以先安静地留在这里。",
  body: "她先陪你留意身体正在发出的声音。",
  general: "这段心声已经被放在这里，不必马上变成一个答案。",
};

const EMOTION_OPENINGS = {
  calm: ["这句话落得很轻。", "这一刻的声音很安静。", "她跟着这句话，慢慢呼吸了一次。"],
  tired: ["你已经撑了一段时间。", "这句话落下来的时候，有一点重。", "她先替这份疲惫留出一个位置。"],
  anxious: ["许多念头正挤在一起。", "这句话里有一些停不下来的声音。", "她先守住其中最需要被接住的一点。"],
  low: ["这句话正在往下沉。", "有些重量，不需要立刻被搬走。", "她没有催促这份低落离开。"],
  comforted: ["这里有一个想被靠近的声音。", "这句话不必继续独自待着。", "她把周围轻轻展开了一些。"],
};

const UNLABELED_OPENINGS = [
  "她没有替这一刻命名，只是把它接住了。",
  "这份感受暂时不需要名字。",
  "她没有急着判断这是什么，只是留在旁边。",
];

const RESPONSE_TITLES = {
  calm: ["这一刻可以慢一点。", "她陪你留在这里。"],
  tired: ["先不用继续撑着。", "这里可以暂时放下一点。"],
  anxious: ["先守住眼前这一点。", "不用一次想完所有事情。"],
  low: ["你不用马上好起来。", "她会陪这份重量待一会儿。"],
  comforted: ["这一次不用独自消化。", "这里给你留了一个位置。"],
};

const LEADING_FILLERS = /^(今天|刚刚|其实|就是|感觉|我觉得|我感觉|有点|真的|突然|现在)[，,。.!！?？\s]*/;

function stableIndex(text, length, salt = 0) {
  const value = Array.from(String(text || "")).reduce(
    (total, character) => (total * 31 + character.codePointAt(0)) % 2147483647,
    17 + salt,
  );
  return length > 0 ? value % length : 0;
}

function detectTheme(text) {
  const normalized = String(text || "").toLowerCase();
  return (
    THEME_RULES.find((rule) =>
      rule.keywords.some((keyword) => normalized.includes(keyword)),
    )?.key || "general"
  );
}

function extractAnchor(text, theme) {
  const clauses = String(text || "")
    .split(/[，。！？!?；;\n]/)
    .map((clause) => clause.trim().replace(LEADING_FILLERS, ""))
    .filter((clause) => clause.length >= 2);
  const themeKeywords = THEME_RULES.find((rule) => rule.key === theme)?.keywords || [];
  const selected =
    clauses.find((clause) => themeKeywords.some((keyword) => clause.includes(keyword))) ||
    clauses[0] ||
    "";

  if (!selected) return "";
  return selected.length > 16 ? `${selected.slice(0, 16)}…` : selected;
}

export function createResponse({ text, emotionKey, emotionDefinition }) {
  const theme = detectTheme(text);
  const anchor = extractAnchor(text, theme);
  const unlabeled = emotionDefinition === "unlabeled";
  const openings = unlabeled
    ? UNLABELED_OPENINGS
    : EMOTION_OPENINGS[emotionKey] || EMOTION_OPENINGS.calm;
  const titles = RESPONSE_TITLES[emotionKey] || RESPONSE_TITLES.calm;
  const opening = openings[stableIndex(text, openings.length)];
  const title = titles[stableIndex(text, titles.length, 7)];
  const anchorLine = anchor ? `“${anchor}”，她听见了。` : "她听见了。";

  return {
    responseTitle: title,
    responseText: `${anchorLine}${opening}${THEME_LINES[theme]}`,
    responseMode: "rule_specific",
    responseTheme: theme,
    responseAnchor: anchor || null,
    responseVariant: stableIndex(text, 3),
  };
}

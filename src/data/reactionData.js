export const REACTION_CODES = {
  CALM_RECEIVE: "calm_receive",
  TIRED_SUPPORT: "tired_support",
  ANXIOUS_STABILIZE: "anxious_stabilize",
  LOW_STAY: "low_stay",
  COMFORTED_SHELTER: "comforted_shelter",
};

export const reactionData = {
  calm: {
    code: REACTION_CODES.CALM_RECEIVE,
    label: "与这份平静一起呼吸",
    action: "breathe",
    copy: "她正在让呼吸和这一刻慢慢同步。",
    visualStatus: "existing_transition",
    assetPath: "/assets/lifeform/lifeform_resonating.png",
  },
  tired: {
    code: REACTION_CODES.TIRED_SUPPORT,
    label: "替疲惫留出支撑",
    action: "soften",
    copy: "她把身体放软了一些，让这句话可以先停下来。",
    visualStatus: "existing_transition",
    assetPath: "/assets/lifeform/lifeform_resonating.png",
  },
  anxious: {
    code: REACTION_CODES.ANXIOUS_STABILIZE,
    label: "守住一小块稳定",
    action: "stabilize",
    copy: "她先接住四散的声音，再守住中间那一点光。",
    visualStatus: "existing_transition",
    assetPath: "/assets/lifeform/lifeform_resonating.png",
  },
  low: {
    code: REACTION_CODES.LOW_STAY,
    label: "陪这份重量停一会儿",
    action: "lower",
    copy: "她没有催它离开，只是慢慢靠近了一些。",
    visualStatus: "existing_transition",
    assetPath: "/assets/lifeform/lifeform_resonating.png",
  },
  comforted: {
    code: REACTION_CODES.COMFORTED_SHELTER,
    label: "围出一块可以靠近的地方",
    action: "shelter",
    copy: "她正在把周围轻轻展开，让这句话不用独自待着。",
    visualStatus: "existing_transition",
    assetPath: "/assets/lifeform/lifeform_resonating.png",
  },
};

export function getReactionForEmotion(emotionKey) {
  return reactionData[emotionKey] || reactionData.calm;
}

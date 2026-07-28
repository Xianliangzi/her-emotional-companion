export const DEFAULT_EMOTION = "calm";

export const emotionData = {
  calm: {
    label: "平静",
    lifeformImage: "/assets/lifeform/lifeform_calm.png",
    emotionImage: "/assets/emotion-space/calm_space.png",
    responseTitle: "今天很安静。",
    responseText: "她会陪你一起待在这片平静里。",
    imageTitle: "缓慢的白色潮汐",
  },
  tired: {
    label: "疲惫",
    lifeformImage: null,
    missingLifeformPath: "/assets/lifeform/lifeform_tired.png",
    emotionImage: "/assets/emotion-space/tired_space.png",
    responseTitle: "今天的光弱了一点。",
    responseText: "没关系，她会陪你在这里停一会儿。",
    imageTitle: "正在下沉的柔软结构",
  },
  anxious: {
    label: "焦虑",
    lifeformImage: "/assets/lifeform/lifeform_anxious.png",
    emotionImage: "/assets/emotion-space/anxious_space.png",
    responseTitle: "你的思绪正在同时移动。",
    responseText: "她会先替你守住一个稳定的位置。",
    imageTitle: "被思绪同时拉向不同方向",
  },
  low: {
    label: "低落",
    lifeformImage: "/assets/lifeform/lifeform_low.png",
    emotionImage: "/assets/emotion-space/low_space.png",
    responseTitle: "今天的世界显得很空。",
    responseText: "你不用马上好起来，她会继续留在这里。",
    imageTitle: "微光留在空房间里",
  },
  comforted: {
    label: "想被安慰",
    lifeformImage: "/assets/lifeform/lifeform_comforted.png",
    emotionImage: "/assets/emotion-space/comforted_space.png",
    responseTitle: "有一些东西正在重新打开。",
    responseText: "这一次，你可以不用独自消化。",
    imageTitle: "重新打开的呼吸",
  },
};

export const emotionOptions = Object.entries(emotionData).map(([key, value]) => ({
  key,
  label: value.label,
}));

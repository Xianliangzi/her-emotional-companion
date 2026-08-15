import { normalizeMemory } from "./memoryEngine.js";

const COLLECTION = "memories";

function toDoc(memory, userId) {
  return {
    id: memory.id,
    user_id: userId,
    created_at: memory.createdAt,
    emotion_key: memory.emotionKey,
    text: memory.text,
    generated_image: memory.generatedImage,
    image_generation_status: memory.imageGenerationStatus,
    persistence_status: "saved",
    memory,
  };
}

function fromDoc(doc) {
  const m = doc.memory || {};
  return normalizeMemory({
    ...m,
    id: doc.id,
    createdAt: m.createdAt || doc.created_at,
    emotionKey: m.emotionKey || doc.emotion_key,
    text: m.text || doc.text,
    generatedImage: m.generatedImage || doc.generated_image,
    imageGenerationStatus:
      m.imageGenerationStatus || doc.image_generation_status,
    persistenceStatus: "saved",
  });
}

export async function fetchUserMemories(database, userId) {
  const result = await database
    .collection(COLLECTION)
    .where({ user_id: userId })
    .orderBy("created_at", "desc")
    .get();

  return (result.data || []).map(fromDoc);
}

export async function saveUserMemory(database, userId, memory) {
  const savedMemory = { ...memory, persistenceStatus: "saved" };
  await database.collection(COLLECTION).add(toDoc(savedMemory, userId));
}

export async function updateUserMemory(database, userId, memory) {
  await database
    .collection(COLLECTION)
    .where({ id: memory.id, user_id: userId })
    .update({
      generated_image: memory.generatedImage,
      image_generation_status: memory.imageGenerationStatus,
      memory,
    });
}

export async function deleteUserMemory(database, userId, memoryId) {
  await database
    .collection(COLLECTION)
    .where({ id: memoryId, user_id: userId })
    .remove();
}

export async function deleteUserMemories(database, userId, memoryIds) {
  if (!memoryIds.length) return;
  await database
    .collection(COLLECTION)
    .where({ id: database.command.in(memoryIds), user_id: userId })
    .remove();
}

export async function clearUserMemories(database, userId) {
  await database.collection(COLLECTION).where({ user_id: userId }).remove();
}

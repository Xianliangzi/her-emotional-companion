import { normalizeMemory } from "./memoryEngine.js";

const MEMORY_TABLE = "memories";

function toMemoryRow(memory, userId) {
  return {
    id: memory.id,
    user_id: userId,
    created_at: memory.createdAt,
    emotion_key: memory.emotionKey,
    text: memory.text,
    generated_image: memory.generatedImage,
    image_generation_status: memory.imageGenerationStatus,
    memory,
  };
}

function fromMemoryRow(row) {
  return normalizeMemory({
    ...(row.memory || {}),
    id: row.id,
    createdAt: row.memory?.createdAt || row.created_at,
    emotionKey: row.memory?.emotionKey || row.emotion_key,
    text: row.memory?.text || row.text,
    generatedImage: row.memory?.generatedImage || row.generated_image,
    imageGenerationStatus:
      row.memory?.imageGenerationStatus || row.image_generation_status,
  });
}

export async function fetchUserMemories(supabase, userId) {
  const { data, error } = await supabase
    .from(MEMORY_TABLE)
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }

  return (data || []).map(fromMemoryRow);
}

export async function saveUserMemory(supabase, userId, memory) {
  const { error } = await supabase
    .from(MEMORY_TABLE)
    .upsert(toMemoryRow(memory, userId), { onConflict: "id" });

  if (error) {
    throw error;
  }
}

export async function updateUserMemory(supabase, userId, memory) {
  const { error } = await supabase
    .from(MEMORY_TABLE)
    .update(toMemoryRow(memory, userId))
    .eq("id", memory.id)
    .eq("user_id", userId);

  if (error) {
    throw error;
  }
}

export async function deleteUserMemory(supabase, userId, memoryId) {
  const { error } = await supabase
    .from(MEMORY_TABLE)
    .delete()
    .eq("id", memoryId)
    .eq("user_id", userId);

  if (error) {
    throw error;
  }
}

export async function clearUserMemories(supabase, userId) {
  const { error } = await supabase
    .from(MEMORY_TABLE)
    .delete()
    .eq("user_id", userId);

  if (error) {
    throw error;
  }
}

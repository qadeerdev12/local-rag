import dotenv from "dotenv";

// Load server/.env (the server is always started from the server/ folder).
dotenv.config({ quiet: true });

function num(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export const config = {
  ollamaHost: process.env.OLLAMA_HOST ?? "http://127.0.0.1:11434",
  chatModel: process.env.CHAT_MODEL ?? "qwen3:8b",
  embedModel: process.env.EMBED_MODEL ?? "nomic-embed-text",
  port: num("PORT", 3001),
  topK: num("TOP_K", 4),
  chunkTokens: num("CHUNK_TOKENS", 500),
  chunkOverlapTokens: num("CHUNK_OVERLAP_TOKENS", 50),
};

import { Ollama, type Message } from "ollama";
import { config } from "./config.js";

export const ollama = new Ollama({ host: config.ollamaHost });

// nomic-embed-text works best when told whether the text is a document or a
// search query. Other embedding models simply see a short harmless prefix.
const DOC_PREFIX = "search_document: ";
const QUERY_PREFIX = "search_query: ";

/**
 * Startup check: is Ollama reachable, and are both models pulled?
 * Returns a list of human-readable problems (empty list = all good).
 */
export async function checkOllama(): Promise<string[]> {
  let installed: string[];
  try {
    const { models } = await ollama.list();
    installed = models.map((m) => m.name);
  } catch {
    return [
      `Could not reach Ollama at ${config.ollamaHost}.`,
      `  → Make sure Ollama is installed and running (start it with: ollama serve)`,
    ];
  }

  const problems: string[] = [];
  for (const model of [config.chatModel, config.embedModel]) {
    // "nomic-embed-text" is listed by Ollama as "nomic-embed-text:latest".
    const found = installed.some((name) => name === model || name === `${model}:latest`);
    if (!found) {
      problems.push(`Model "${model}" is not pulled.`, `  → Run: ollama pull ${model}`);
    }
  }
  return problems;
}

/** Embed document chunks (in small batches, so huge files don't time out). */
export async function embedDocuments(texts: string[]): Promise<number[][]> {
  const batchSize = 16;
  const all: number[][] = [];
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize).map((t) => DOC_PREFIX + t);
    const { embeddings } = await ollama.embed({ model: config.embedModel, input: batch });
    all.push(...embeddings);
  }
  return all;
}

/** Embed a single user question. */
export async function embedQuery(text: string): Promise<number[]> {
  const { embeddings } = await ollama.embed({ model: config.embedModel, input: QUERY_PREFIX + text });
  return embeddings[0];
}

/** Stream the chat model's answer, yielding one text piece at a time. */
export async function* chatStream(messages: Message[]): AsyncGenerator<string> {
  const stream = await ollama.chat({
    model: config.chatModel,
    messages,
    stream: true,
    think: false, // Qwen3 "thinking" off: we only want the final answer.
    options: { temperature: 0.2 },
  });
  for await (const part of stream) {
    if (part.message.content) yield part.message.content;
  }
}

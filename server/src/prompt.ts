import type { Message } from "ollama";
import type { SearchResult } from "./store.js";

const SYSTEM_PROMPT = `You are a helpful assistant that answers questions about the user's documents.

Rules:
- Answer ONLY using the information in the CONTEXT below. Do not use outside knowledge.
- After each sentence or paragraph, cite the file it came from in square brackets, e.g. [report.pdf].
- If the CONTEXT does not contain the answer, reply exactly: "I don't know." and nothing else.
- Be concise.`;

/** Build the messages for the chat model: rules + retrieved chunks + the question. */
export function buildMessages(question: string, chunks: SearchResult[]): Message[] {
  const context = chunks
    .map((c, i) => `--- Source ${i + 1}: ${c.filename} (chunk ${c.chunkIndex}) ---\n${c.text}`)
    .join("\n\n");

  return [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: `CONTEXT:\n${context}\n\nQUESTION: ${question}` },
  ];
}

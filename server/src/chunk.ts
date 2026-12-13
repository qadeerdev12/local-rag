/**
 * Split text into overlapping chunks.
 *
 * We don't run a real tokenizer here. A common rule of thumb for English is
 * 1 token ≈ 0.75 words, so 500 tokens ≈ 375 words. That's close enough
 * for a learning project and keeps the code dependency-free.
 */
const WORDS_PER_TOKEN = 0.75;

export function chunkText(text: string, chunkTokens: number, overlapTokens: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const size = Math.max(1, Math.round(chunkTokens * WORDS_PER_TOKEN));
  const overlap = Math.min(size - 1, Math.round(overlapTokens * WORDS_PER_TOKEN));
  const step = size - overlap;

  const chunks: string[] = [];
  for (let start = 0; start < words.length; start += step) {
    chunks.push(words.slice(start, start + size).join(" "));
    if (start + size >= words.length) break; // last chunk reached the end
  }
  return chunks;
}

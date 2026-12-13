import fs from "node:fs";
import path from "node:path";

/** One chunk of a document, plus its embedding vector. */
export interface StoredChunk {
  id: string;
  filename: string;
  chunkIndex: number;
  text: string;
  embedding: number[];
}

interface StoreFile {
  embedModel: string; // which model made the embeddings (vectors from different models don't mix)
  chunks: StoredChunk[];
}

export interface SearchResult {
  filename: string;
  chunkIndex: number;
  text: string;
  score: number;
}

const STORE_PATH = path.resolve("data", "store.json");

/**
 * A tiny vector store: everything lives in memory and is saved to a JSON
 * file after each change. Fine for a few thousand chunks.
 */
export class VectorStore {
  private data: StoreFile;

  constructor(private embedModel: string) {
    this.data = { embedModel, chunks: [] };
    if (fs.existsSync(STORE_PATH)) {
      this.data = JSON.parse(fs.readFileSync(STORE_PATH, "utf8")) as StoreFile;
    }
  }

  /** True if the saved vectors came from a different embedding model. */
  get modelMismatch(): boolean {
    return this.data.chunks.length > 0 && this.data.embedModel !== this.embedModel;
  }

  /** Add (or replace) all chunks of one document. */
  replaceDocument(filename: string, chunks: StoredChunk[]): void {
    this.data.chunks = this.data.chunks.filter((c) => c.filename !== filename).concat(chunks);
    this.data.embedModel = this.embedModel;
    this.save();
  }

  deleteDocument(filename: string): boolean {
    const before = this.data.chunks.length;
    this.data.chunks = this.data.chunks.filter((c) => c.filename !== filename);
    this.save();
    return this.data.chunks.length < before;
  }

  /** List documents with how many chunks each one has. */
  listDocuments(): { filename: string; chunks: number }[] {
    const counts = new Map<string, number>();
    for (const c of this.data.chunks) counts.set(c.filename, (counts.get(c.filename) ?? 0) + 1);
    return [...counts].map(([filename, chunks]) => ({ filename, chunks }));
  }

  get size(): number {
    return this.data.chunks.length;
  }

  /** Return the k chunks most similar to the query vector. */
  search(queryEmbedding: number[], k: number): SearchResult[] {
    return this.data.chunks
      .map((c) => ({
        filename: c.filename,
        chunkIndex: c.chunkIndex,
        text: c.text,
        score: cosineSimilarity(queryEmbedding, c.embedding),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, k);
  }

  private save(): void {
    fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(this.data));
  }
}

/** cos(a, b) = (a · b) / (|a| * |b|). 1 = same direction, 0 = unrelated. */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

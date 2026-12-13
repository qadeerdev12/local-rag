import { Router } from "express";
import multer from "multer";
import path from "node:path";
import { config } from "../config.js";
import { chunkText } from "../chunk.js";
import { extractTextFromFile, SUPPORTED_EXTENSIONS } from "../extract.js";
import { embedDocuments } from "../ollama.js";
import type { StoredChunk, VectorStore } from "../store.js";

// Keep uploads in memory; we only need the text, not the original file.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (SUPPORTED_EXTENSIONS.includes(ext)) cb(null, true);
    else cb(new Error(`Unsupported file type "${ext}". Use ${SUPPORTED_EXTENSIONS.join(", ")}.`));
  },
});

export function documentsRouter(store: VectorStore): Router {
  const router = Router();

  router.get("/documents", (_req, res) => {
    res.json(store.listDocuments());
  });

  router.delete("/documents/:filename", (req, res) => {
    const deleted = store.deleteDocument(req.params.filename);
    if (!deleted) return res.status(404).json({ error: "Document not found." });
    res.json({ ok: true });
  });

  router.post("/upload", upload.single("file"), async (req, res) => {
    if (!req.file) return res.status(400).json({ error: "No file was uploaded." });

    // multer reads names as latin1; convert so names like "résumé.pdf" survive.
    const filename = Buffer.from(req.file.originalname, "latin1").toString("utf8");

    // 1. Extract text
    let text: string;
    try {
      text = await extractTextFromFile(filename, req.file.buffer);
    } catch (err) {
      return res.status(400).json({ error: `Could not read "${filename}": ${(err as Error).message}` });
    }

    // 2. Chunk
    const pieces = chunkText(text, config.chunkTokens, config.chunkOverlapTokens);
    if (pieces.length === 0) {
      return res.status(400).json({
        error: `No text found in "${filename}". (Scanned PDFs without a text layer are not supported.)`,
      });
    }

    // 3. Embed
    let embeddings: number[][];
    try {
      embeddings = await embedDocuments(pieces);
    } catch (err) {
      return res.status(502).json({
        error: `Embedding failed with model "${config.embedModel}": ${(err as Error).message}`,
      });
    }

    // 4. Save
    const chunks: StoredChunk[] = pieces.map((piece, i) => ({
      id: `${filename}#${i}`,
      filename,
      chunkIndex: i,
      text: piece,
      embedding: embeddings[i],
    }));
    store.replaceDocument(filename, chunks);

    console.log(`Indexed "${filename}": ${chunks.length} chunks`);
    res.json({ filename, chunks: chunks.length });
  });

  return router;
}

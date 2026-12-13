import { Router } from "express";
import { config } from "../config.js";
import { chatStream, embedQuery } from "../ollama.js";
import { buildMessages } from "../prompt.js";
import type { VectorStore } from "../store.js";

/**
 * POST /api/chat  { question: string }
 *
 * The response is streamed as newline-delimited JSON (one JSON object per line):
 *   {"type":"sources","sources":[...]}   ← sent first
 *   {"type":"token","text":"..."}        ← many of these
 *   {"type":"done"}                      ← or {"type":"error","message":"..."}
 */
export function chatRouter(store: VectorStore): Router {
  const router = Router();

  router.post("/chat", async (req, res) => {
    const question = typeof req.body?.question === "string" ? req.body.question.trim() : "";
    if (!question) return res.status(400).json({ error: "Please enter a question." });
    if (store.size === 0) return res.status(400).json({ error: "Upload a document first." });

    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache");
    const send = (event: object) => res.write(JSON.stringify(event) + "\n");

    try {
      // 1. Embed the question and find the most similar chunks
      const queryEmbedding = await embedQuery(question);
      const results = store.search(queryEmbedding, config.topK);
      send({ type: "sources", sources: results });

      // 2. Ask the model, streaming its answer back token by token
      for await (const token of chatStream(buildMessages(question, results))) {
        if (res.destroyed) break; // the browser went away
        send({ type: "token", text: token });
      }
      send({ type: "done" });
    } catch (err) {
      console.error("Chat error:", err);
      send({ type: "error", message: `Model error: ${(err as Error).message}` });
    }
    res.end();
  });

  return router;
}

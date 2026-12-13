import express, { type NextFunction, type Request, type Response } from "express";
import { config } from "./config.js";
import { checkOllama } from "./ollama.js";
import { VectorStore } from "./store.js";
import { chatRouter } from "./routes/chat.js";
import { documentsRouter } from "./routes/documents.js";

async function main() {
  // 1. Make sure Ollama is running and both models are available.
  const problems = await checkOllama();
  if (problems.length > 0) {
    console.error("\n❌ Ollama is not ready:\n");
    for (const line of problems) console.error("  " + line);
    console.error("\nFix the above, then start the server again.\n");
    process.exit(1);
  }
  console.log(`✅ Ollama OK at ${config.ollamaHost} (chat: ${config.chatModel}, embeddings: ${config.embedModel})`);

  // 2. Load the vector store from disk.
  const store = new VectorStore(config.embedModel);
  if (store.modelMismatch) {
    console.warn(
      `⚠️  data/store.json was built with a different embedding model than "${config.embedModel}".\n` +
        `   Delete server/data/store.json and re-upload your documents.`,
    );
  }

  // 3. Set up the API.
  const app = express();
  app.use(express.json());
  app.use("/api", documentsRouter(store));
  app.use("/api", chatRouter(store));

  // Catch-all error handler (e.g. multer "file too large", bad file type).
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err.message);
    const message = err.message === "File too large" ? "File is too large (max 25 MB)." : err.message;
    res.status(400).json({ error: message });
  });

  // 127.0.0.1 (not "localhost") so the Vite proxy always finds us over IPv4.
  app.listen(config.port, "127.0.0.1", () => {
    console.log(`🚀 API listening on http://127.0.0.1:${config.port}`);
  });
}

main();

# Local RAG

A small **retrieval-augmented generation** app: upload documents, then ask questions about them.
Everything runs on your machine. The LLM and embeddings come from [Ollama](https://ollama.com), and the vectors live in a JSON file.

- **Backend:** Node.js + Express (TypeScript), in `server/`
- **Frontend:** React + Vite (TypeScript), in `client/`
- **Chat model:** `qwen3:8b` · **Embedding model:** `nomic-embed-text`
- **Vector store:** `server/data/store.json`, searched with cosine similarity in plain TypeScript

## Setup

### 1. Install the prerequisites
- **Node.js 20+** (check with `node -v`)
- **Ollama**: download it from https://ollama.com/download. It runs at `http://localhost:11434` by default.

### 2. Pull the models
```bash
ollama pull qwen3:8b
```
```bash
ollama pull nomic-embed-text
```

### 3. Install the dependencies (both apps, from the project root)
```bash
npm install
```

### 4. Create your `.env`
```bash
cp server/.env.example server/.env
```
The defaults work as they are. Edit the file to change models, the Ollama URL, the port, or the chunking settings.

### 5. Run it
```bash
npm run dev
```
This starts the API on http://localhost:3001 and the UI on **http://localhost:5173**. Open the UI in your browser.

On startup the server checks that Ollama is reachable and that both models are pulled. If something is missing, it stops and prints the exact fix, for example:

```
❌ Ollama is not ready:

  Model "qwen3:8b" is not pulled.
    → Run: ollama pull qwen3:8b
```

## How it works

```
Upload ─► extract text ─► split into chunks ─► embed each chunk ─► save to store.json

Question ─► embed question ─► top-4 chunks by cosine similarity ─► prompt Qwen ─► stream answer
```

1. **Extract** (`server/src/extract.ts`): `.txt` and `.md` are read as text, and PDFs go through [`unpdf`](https://github.com/unjs/unpdf).
2. **Chunk** (`server/src/chunk.ts`): about 500-token chunks with about 50 tokens of overlap. Tokens are estimated as 1 token ≈ 0.75 words, so no tokenizer is needed.
3. **Embed** (`server/src/ollama.ts`): `nomic-embed-text` expects a `search_document:` prefix on chunks and a `search_query:` prefix on questions, so the code adds them.
4. **Store** (`server/src/store.ts`): each chunk is saved with its filename, chunk index, text and embedding. Uploading a file with the same name replaces the old copy.
5. **Retrieve and answer** (`server/src/routes/chat.ts`, `server/src/prompt.ts`): the top 4 chunks go into a prompt that tells the model to answer **only** from that context, cite the file in `[brackets]`, and say *"I don't know."* when the context doesn't cover the question.
6. **Stream**: the server sends newline-delimited JSON. First comes a `sources` event, then one `token` event per piece of text, then `done` (or `error`). The UI appends tokens as they arrive and shows the chunks under a collapsible **Sources** section.

Qwen3's "thinking" mode is turned off (`think: false`), so only the final answer is streamed.

## Configuration (`server/.env`)

| Variable | Default | Notes |
|---|---|---|
| `OLLAMA_HOST` | `http://127.0.0.1:11434` | Where Ollama runs |
| `CHAT_MODEL` | `qwen3:8b` | Any Ollama chat model |
| `EMBED_MODEL` | `nomic-embed-text` | Any Ollama embedding model |
| `PORT` | `3001` | API port (if you change it, also change the proxy in `client/vite.config.ts`) |
| `TOP_K` | `4` | Chunks retrieved per question |
| `CHUNK_TOKENS` | `500` | Approximate chunk size |
| `CHUNK_OVERLAP_TOKENS` | `50` | Approximate overlap |

**Swapping models:** change `CHAT_MODEL` freely. If you change `EMBED_MODEL`, delete `server/data/store.json` and upload your documents again: vectors from different embedding models can't be compared. The server warns you on startup if they don't match.

## API

| Method | Path | Body | Purpose |
|---|---|---|---|
| `POST` | `/api/upload` | multipart, field `file` | Index a PDF, .txt or .md (max 25 MB) |
| `GET` | `/api/documents` | | List indexed documents |
| `DELETE` | `/api/documents/:filename` | | Remove a document |
| `POST` | `/api/chat` | `{ "question": "..." }` | Streamed answer (NDJSON) |

## Limitations (by design, to keep it simple)
- Each question is answered on its own; there's no chat history.
- Scanned PDFs (images without a text layer) produce no text and are rejected.
- The whole store is held in memory and rewritten on every upload. That's fine for a few thousand chunks.
- Token counts are estimates, not exact.

## Troubleshooting
- **"Could not reach Ollama"**: start Ollama (open the app, or run `ollama serve`) and check `OLLAMA_HOST`.
- **The first answer is slow**: Ollama loads the model into memory on first use. Later answers are faster.
- **The answer is "I don't know." but the document should cover it**: open **Sources** to see what was retrieved. Try rephrasing, or raise `TOP_K`.

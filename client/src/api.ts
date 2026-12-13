export interface DocumentInfo {
  filename: string;
  chunks: number;
}

export interface Source {
  filename: string;
  chunkIndex: number;
  text: string;
  score: number;
}

/** Events streamed by POST /api/chat (one JSON object per line). */
export type ChatEvent =
  | { type: "sources"; sources: Source[] }
  | { type: "token"; text: string }
  | { type: "done" }
  | { type: "error"; message: string };

/** Throw a readable error if the server answered with an error status. */
async function ensureOk(res: Response): Promise<void> {
  if (res.ok) return;
  const body = await res.json().catch(() => null);
  throw new Error(body?.error ?? `Request failed (${res.status}). Is the server running?`);
}

export async function listDocuments(): Promise<DocumentInfo[]> {
  const res = await fetch("/api/documents");
  await ensureOk(res);
  return res.json();
}

export async function uploadFile(file: File): Promise<DocumentInfo> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/upload", { method: "POST", body: form });
  await ensureOk(res);
  return res.json();
}

export async function deleteDocument(filename: string): Promise<void> {
  const res = await fetch(`/api/documents/${encodeURIComponent(filename)}`, { method: "DELETE" });
  await ensureOk(res);
}

/** Ask a question and call onEvent for every streamed event. */
export async function askQuestion(question: string, onEvent: (event: ChatEvent) => void): Promise<void> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
  });
  await ensureOk(res);

  // Read the body as it arrives and split it into lines.
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop()!; // keep the last (possibly incomplete) line for later
    for (const line of lines) {
      if (line.trim()) onEvent(JSON.parse(line) as ChatEvent);
    }
  }
}

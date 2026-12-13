import { useEffect, useRef, useState, type FormEvent } from "react";
import { askQuestion, type Source } from "../api";
import Sources from "./Sources";

interface Message {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  error?: string;
}

export default function Chat({ hasDocuments }: { hasDocuments: boolean }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Keep the newest text in view while the answer streams in.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  /** Update the last message (the assistant answer being streamed). */
  function updateLast(change: (m: Message) => Message) {
    setMessages((prev) => [...prev.slice(0, -1), change(prev[prev.length - 1])]);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const question = input.trim();
    if (!question || loading) return;

    setInput("");
    setLoading(true);
    setMessages((prev) => [...prev, { role: "user", content: question }, { role: "assistant", content: "" }]);

    try {
      await askQuestion(question, (event) => {
        if (event.type === "sources") updateLast((m) => ({ ...m, sources: event.sources }));
        if (event.type === "token") updateLast((m) => ({ ...m, content: m.content + event.text }));
        if (event.type === "error") updateLast((m) => ({ ...m, error: event.message }));
      });
    } catch (err) {
      updateLast((m) => ({ ...m, error: (err as Error).message }));
    }
    setLoading(false);
  }

  return (
    <main className="chat">
      <div className="messages">
        {messages.length === 0 && (
          <p className="muted empty">
            {hasDocuments ? "Ask a question about your documents." : "Upload a document to get started."}
          </p>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`message ${m.role}`}>
            <div className="bubble">
              {m.content || (loading && i === messages.length - 1 && !m.error ? <span className="muted">Thinking…</span> : null)}
              {m.error && <p className="error">{m.error}</p>}
            </div>
            {m.sources && <Sources sources={m.sources} />}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <form className="composer" onSubmit={handleSubmit}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a question…"
          disabled={loading}
          autoFocus
        />
        <button type="submit" disabled={loading || !input.trim()}>
          {loading ? "…" : "Send"}
        </button>
      </form>
    </main>
  );
}

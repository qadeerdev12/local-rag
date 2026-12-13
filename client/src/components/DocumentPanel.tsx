import { useState, type ChangeEvent } from "react";
import { deleteDocument, uploadFile, type DocumentInfo } from "../api";

interface Props {
  documents: DocumentInfo[];
  onChange: () => void;
  loadError: string | null;
}

export default function DocumentPanel({ documents, onChange, loadError }: Props) {
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ""; // allow picking the same file again later
    setBusy(true);
    setError(null);

    // Upload one by one so the status line is easy to follow.
    for (const file of files) {
      setStatus(`Indexing ${file.name}…`);
      try {
        await uploadFile(file);
      } catch (err) {
        setError((err as Error).message);
      }
      onChange();
    }
    setStatus(null);
    setBusy(false);
  }

  async function handleDelete(filename: string) {
    try {
      await deleteDocument(filename);
      onChange();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <aside className="sidebar">
      <h1>Local RAG</h1>

      <label className={`upload ${busy ? "disabled" : ""}`}>
        <input type="file" accept=".pdf,.txt,.md" multiple disabled={busy} onChange={handleFiles} />
        {busy ? "Uploading…" : "+ Upload PDF, .txt or .md"}
      </label>

      {status && <p className="status">{status}</p>}
      {(error || loadError) && <p className="error">{error ?? loadError}</p>}

      <h2>Documents</h2>
      {documents.length === 0 ? (
        <p className="muted">No documents yet.</p>
      ) : (
        <ul className="doc-list">
          {documents.map((d) => (
            <li key={d.filename}>
              <span title={d.filename}>{d.filename}</span>
              <small>{d.chunks} {d.chunks === 1 ? "chunk" : "chunks"}</small>
              <button onClick={() => handleDelete(d.filename)} title="Remove">
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

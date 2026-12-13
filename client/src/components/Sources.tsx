import type { Source } from "../api";

/** Collapsible list of the chunks that were sent to the model. */
export default function Sources({ sources }: { sources: Source[] }) {
  if (sources.length === 0) return null;
  return (
    <details className="sources">
      <summary>Sources ({sources.length})</summary>
      {sources.map((s, i) => (
        <div key={i} className="source">
          <div className="source-header">
            <strong>{s.filename}</strong> · chunk {s.chunkIndex} · similarity {s.score.toFixed(2)}
          </div>
          <p>{s.text}</p>
        </div>
      ))}
    </details>
  );
}

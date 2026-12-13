import { useCallback, useEffect, useState } from "react";
import { listDocuments, type DocumentInfo } from "./api";
import Chat from "./components/Chat";
import DocumentPanel from "./components/DocumentPanel";

export default function App() {
  const [documents, setDocuments] = useState<DocumentInfo[]>([]);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    listDocuments()
      .then((docs) => {
        setDocuments(docs);
        setError(null);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  useEffect(refresh, [refresh]);

  // The server may still be starting (checking Ollama) when the page first loads.
  // While there's an error, retry every 2 seconds; the message clears once it connects.
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(refresh, 2000);
    return () => clearTimeout(timer);
  }, [error, refresh]);

  return (
    <div className="layout">
      <DocumentPanel documents={documents} onChange={refresh} loadError={error} />
      <Chat hasDocuments={documents.length > 0} />
    </div>
  );
}

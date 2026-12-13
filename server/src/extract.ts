import path from "node:path";
import { extractText } from "unpdf";

export const SUPPORTED_EXTENSIONS = [".pdf", ".txt", ".md"];

/** Turn an uploaded file into plain text. Throws if the type is unsupported. */
export async function extractTextFromFile(filename: string, data: Buffer): Promise<string> {
  const ext = path.extname(filename).toLowerCase();

  if (ext === ".txt" || ext === ".md") {
    return data.toString("utf8");
  }

  if (ext === ".pdf") {
    const { text } = await extractText(new Uint8Array(data), { mergePages: true });
    return text;
  }

  throw new Error(`Unsupported file type "${ext}". Use ${SUPPORTED_EXTENSIONS.join(", ")}.`);
}

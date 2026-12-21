import { resolveAttachmentSources, type AttachmentSource } from "./attachmentResolver";

/** What the gallery's file picker offers besides pictures. */
export const ATTACHMENT_DOCUMENT_ACCEPT = ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.rtf,.txt,.csv";
export const ATTACHMENT_ACCEPT = `image/*,${ATTACHMENT_DOCUMENT_ACCEPT}`;

const DOCUMENT_EXTENSIONS = new Set(ATTACHMENT_DOCUMENT_ACCEPT.split(",").map((ext) => ext.slice(1)));
const DOCUMENT_TYPE =
  /^(application\/(pdf|msword|rtf|vnd\.(ms-|openxmlformats-|oasis\.opendocument\.))|text\/(plain|csv))/i;

export type AttachmentFileKind = "pdf" | "word" | "excel" | "powerpoint" | "text" | "file";

export function attachmentFileExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

/** Whether a picked file is a document the gallery takes (a picture is not one). */
export function isAttachmentDocument(file: { name: string; type: string }): boolean {
  return DOCUMENT_EXTENSIONS.has(attachmentFileExtension(file.name)) || DOCUMENT_TYPE.test(file.type);
}

export function attachmentFileKind(name: string): AttachmentFileKind {
  const ext = attachmentFileExtension(name);
  if (ext === "pdf") return "pdf";
  if (["doc", "docx", "odt", "rtf"].includes(ext)) return "word";
  if (["xls", "xlsx", "ods", "csv"].includes(ext)) return "excel";
  if (["ppt", "pptx", "odp"].includes(ext)) return "powerpoint";
  if (ext === "txt") return "text";
  return "file";
}

/** The short label on a file's badge: its extension, upper-cased. */
export function attachmentFileBadge(name: string): string {
  return (attachmentFileExtension(name) || "file").slice(0, 4).toUpperCase();
}

export function formatFileSize(bytes: number | undefined): string {
  if (!bytes || bytes < 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, "")} MB`;
}

/** Document addresses a link may point to: web and blob addresses, and `data:` of a document type. */
export function safeFileSrc(src: string | undefined): string | undefined {
  const value = src?.trim();
  if (!value) return undefined;
  if (/^data:(application|text)\/[a-z0-9.+-]+[;,]/i.test(value)) return DOCUMENT_TYPE.test(value.slice(5)) ? value : undefined;
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(value)?.[1]?.toLowerCase();
  if (!scheme) return value;
  return ["http", "https", "blob"].includes(scheme) ? value : undefined;
}

/** One document of a question's attachments. */
export type AttachmentFileItem = {
  sources: AttachmentSource[];
  name: string;
  size: number;
  caption: string;
};

type GalleryItem = {
  imageLink?: string;
  text?: string;
  fileName?: string;
  fileSize?: number | string;
  locText?: { pureText: string };
};

/** A gallery item is a document when it carries a file name. */
export function isAttachmentFileItem(item: GalleryItem | undefined): boolean {
  return !!item?.fileName;
}

export function attachmentFilesOf(question: unknown): AttachmentFileItem[] {
  const gallery = (question as { attachments?: GalleryItem[] } | undefined)?.attachments ?? [];
  const files: AttachmentFileItem[] = [];
  for (const item of gallery) {
    if (!item || !isAttachmentFileItem(item)) continue;
    const sources = resolveAttachmentSources(item.imageLink, safeFileSrc);
    if (!sources.length) continue;
    files.push({
      sources,
      name: String(item.fileName),
      size: Number(item.fileSize) || 0,
      caption: (item.locText ? item.locText.pureText : (item.text ?? "")).trim(),
    });
  }
  return files;
}

/** What a document's row says: the description when there is one, else its name; then name and size. */
/** Text that reads left to right (a size, a file name) inside a line of either direction. */
export function isolateLtr(text: string): string {
  return text ? `\u2066${text}\u2069` : "";
}

export function attachmentFileLabel(file: AttachmentFileItem): { title: string; titleDir: "auto" | "ltr"; meta: string } {
  const size = isolateLtr(formatFileSize(file.size));
  // A file name reads left to right whatever its script, so ".docx" stays last; it sits in an
  // isolate so it cannot reorder the rest of the line (U+2066 ... U+2069).
  const name = file.caption ? isolateLtr(file.name) : "";
  return {
    title: file.caption || file.name,
    titleDir: file.caption ? "auto" : "ltr",
    meta: [name, size].filter(Boolean).join(" · "),
  };
}

/** The address of the first source that gives a safe one, or undefined. */
export async function resolveAttachmentFileUrl(sources: AttachmentSource[]): Promise<string | undefined> {
  for (const source of sources) {
    try {
      const url = safeFileSrc((typeof source === "function" ? await source() : source) ?? undefined);
      if (url) return url;
    } catch {
      // this source is out; the next one is tried
    }
  }
  return undefined;
}

/** What a browser can show in a tab, by extension; the rest can only be downloaded. */
const VIEW_TYPE: Record<string, string> = {
  pdf: "application/pdf",
  txt: "text/plain;charset=utf-8",
  csv: "text/csv;charset=utf-8",
};

export function attachmentFileCanOpen(name: string): boolean {
  return attachmentFileExtension(name) in VIEW_TYPE;
}

function clickLink(url: string, name: string, mode: "open" | "download"): void {
  const link = document.createElement("a");
  link.href = url;
  link.rel = "noopener noreferrer";
  if (mode === "open") link.target = "_blank";
  else link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/**
 * Opens a document in a new tab, or saves it under its name. The host's download often comes back
 * as a `blob:` of no type, which a tab would save instead of show, so it is read and given the type
 * its extension names first. Returns false when no source gave an address or the file could not be read.
 */
export async function actOnAttachmentFile(file: AttachmentFileItem, mode: "open" | "download"): Promise<boolean> {
  const url = await resolveAttachmentFileUrl(file.sources);
  if (!url) return false;
  const local = /^(blob|data):/i.test(url);
  try {
    if (mode === "open") {
      if (!local) return clickLink(url, file.name, mode), true;
      const blob = await (await fetch(url)).blob();
      const typed = URL.createObjectURL(new Blob([blob], { type: VIEW_TYPE[attachmentFileExtension(file.name)] ?? blob.type }));
      clickLink(typed, file.name, mode);
      setTimeout(() => URL.revokeObjectURL(typed), 5 * 60_000);
      return true;
    }
    if (local) return clickLink(url, file.name, mode), true;
    try {
      // A web address on another site ignores `download`, so it is fetched and saved from here when it allows
      const response = await fetch(url);
      if (!response.ok) throw new Error(String(response.status));
      const saved = URL.createObjectURL(await response.blob());
      clickLink(saved, file.name, mode);
      setTimeout(() => URL.revokeObjectURL(saved), 60_000);
    } catch {
      clickLink(url, file.name, mode);
    }
    return true;
  } catch {
    return false;
  }
}

/** The words on a document's actions, in the form's language. */
export function attachmentFileStrings(locale: string | undefined) {
  return String(locale ?? "").startsWith("fa")
    ? { open: "باز کردن", download: "دانلود", failed: "فایل باز نشد", images: "تصاویر", documents: "اسناد" }
    : { open: "Open", download: "Download", failed: "The file could not be opened", images: "Images", documents: "Documents" };
}

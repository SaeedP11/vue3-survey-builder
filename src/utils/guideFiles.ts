import { resolveGuideSources, type GuideImageSource } from "./guideResolver";

/** What the gallery's file picker offers besides pictures. */
export const GUIDE_DOCUMENT_ACCEPT = ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.rtf,.txt,.csv";
export const GUIDE_GALLERY_ACCEPT = `image/*,${GUIDE_DOCUMENT_ACCEPT}`;

const DOCUMENT_EXTENSIONS = new Set(GUIDE_DOCUMENT_ACCEPT.split(",").map((ext) => ext.slice(1)));
const DOCUMENT_TYPE =
  /^(application\/(pdf|msword|rtf|vnd\.(ms-|openxmlformats-|oasis\.opendocument\.))|text\/(plain|csv))/i;

export type GuideFileKind = "pdf" | "word" | "excel" | "powerpoint" | "text" | "file";

export function guideFileExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

/** Whether a picked file is a document the gallery takes (a picture is not one). */
export function isGuideDocument(file: { name: string; type: string }): boolean {
  return DOCUMENT_EXTENSIONS.has(guideFileExtension(file.name)) || DOCUMENT_TYPE.test(file.type);
}

export function guideFileKind(name: string): GuideFileKind {
  const ext = guideFileExtension(name);
  if (ext === "pdf") return "pdf";
  if (["doc", "docx", "odt", "rtf"].includes(ext)) return "word";
  if (["xls", "xlsx", "ods", "csv"].includes(ext)) return "excel";
  if (["ppt", "pptx", "odp"].includes(ext)) return "powerpoint";
  if (ext === "txt") return "text";
  return "file";
}

/** The short label on a file's badge: its extension, upper-cased. */
export function guideFileBadge(name: string): string {
  return (guideFileExtension(name) || "file").slice(0, 4).toUpperCase();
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

/** One document of a question's guide. */
export type GuideFileItem = {
  sources: GuideImageSource[];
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
export function isGuideFileItem(item: GalleryItem | undefined): boolean {
  return !!item?.fileName;
}

export function guideFileItemsOf(question: unknown): GuideFileItem[] {
  const gallery = (question as { guideImages?: GalleryItem[] } | undefined)?.guideImages ?? [];
  const files: GuideFileItem[] = [];
  for (const item of gallery) {
    if (!item || !isGuideFileItem(item)) continue;
    const sources = resolveGuideSources(item.imageLink, safeFileSrc);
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
export function guideFileLabel(file: GuideFileItem): { title: string; meta: string } {
  const size = formatFileSize(file.size);
  return {
    title: file.caption || file.name,
    meta: [file.caption ? file.name : "", size].filter(Boolean).join(" · "),
  };
}

/** The address of the first source that gives a safe one, or undefined. */
export async function resolveGuideFileUrl(sources: GuideImageSource[]): Promise<string | undefined> {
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

/** An address a link can carry at once: the first source that is already one. */
export function guideFileHref(sources: GuideImageSource[]): string | undefined {
  for (const source of sources) {
    const url = typeof source === "string" ? safeFileSrc(source) : undefined;
    if (url) return url;
  }
  return undefined;
}

/** Opens a document: web addresses in a new tab, blobs and `data:` files as a download under their name. */
export function openGuideFile(url: string, name: string): void {
  const link = document.createElement("a");
  link.href = url;
  link.rel = "noopener noreferrer";
  if (/^(blob|data):/i.test(url)) link.download = name;
  else link.target = "_blank";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/**
 * Click handler for a document link: a link with an address does its own thing; one whose address
 * must be fetched first is resolved here, then opened.
 */
export function onGuideFileClick(event: Event, file: GuideFileItem, onFail?: () => void): void {
  if ((event.currentTarget as HTMLAnchorElement | null)?.getAttribute("href")) return;
  event.preventDefault();
  void resolveGuideFileUrl(file.sources).then((url) => (url ? openGuideFile(url, file.name) : onFail?.()));
}

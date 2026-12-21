import { Question, Serializer } from "survey-core";
import { safeImageSrc } from "./resultContent";
import { resolveAttachmentSources } from "./attachmentResolver";
import {
  attachmentFileBadge,
  attachmentFilesOf,
  attachmentFileKind,
  attachmentFileCanOpen,
  attachmentFileLabel,
  attachmentFileStrings,
  actOnAttachmentFile,
  type AttachmentFileItem,
} from "./attachmentFiles";
export { setAttachmentResolver } from "./attachmentResolver";
export type { AttachmentResolver, AttachmentSource } from "./attachmentResolver";
import type { AttachmentSource } from "./attachmentResolver";

export function attachmentSourcesOfValue(value: string | undefined): AttachmentSource[] {
  return resolveAttachmentSources(value, safeImageSrc);
}

/** The sources to try for a question's single attachment image, in order; unsafe addresses are dropped. */
export function attachmentSourcesOf(question: unknown): AttachmentSource[] {
  return attachmentSourcesOfValue((question as { attachmentImage?: string } | undefined)?.attachmentImage);
}

/** One picture of a question's attachments: where to load it from, its description and its caption. */
export type AttachmentImageItem = { sources: AttachmentSource[]; alt: string; caption: string };

/** Every attachment picture of a question: the single attachment image first, then its gallery, in order. */
export function attachmentImagesOf(question: unknown): AttachmentImageItem[] {
  const items: AttachmentImageItem[] = [];
  const single = attachmentSourcesOf(question);
  if (single.length) items.push({ sources: single, alt: attachmentImageAltOf(question), caption: "" });
  type GalleryItem = { imageLink?: string; text?: string; fileName?: string; locText?: { pureText: string } };
  const gallery = (question as { attachments?: GalleryItem[] } | undefined)?.attachments ?? [];
  for (const item of gallery) {
    // A document of the gallery is drawn as a file, not as a picture
    if (item?.fileName) continue;
    const sources = attachmentSourcesOfValue(item?.imageLink);
    // `text` falls back to the item's value when no caption was typed; the caption itself does not
    const text = (item?.locText ? item.locText.pureText : (item?.text ?? "")).trim();
    if (sources.length) items.push({ sources, alt: text, caption: text });
  }
  return items;
}

/** The first address of a question's attachment image when it is a plain one; "" otherwise. */
export function attachmentImageOf(question: unknown): string {
  const first = attachmentSourcesOf(question)[0];
  return typeof first === "string" ? (safeImageSrc(first) ?? "") : "";
}

/**
 * Walks `sources` for an image: `next()` shows the first that gives a safe address, and is called
 * again each time the shown one fails to load. `fail` runs when they are used up.
 */
export function attachmentLoader(sources: AttachmentSource[], show: (src: string) => void, fail: () => void) {
  let index = -1;
  let stopped = false;
  const next = async (): Promise<void> => {
    while (!stopped && ++index < sources.length) {
      try {
        const source = sources[index]!;
        const src = safeImageSrc((typeof source === "function" ? await source() : source) ?? undefined);
        if (src) return stopped ? undefined : show(src);
      } catch {
        // this source is out; the next one is tried
      }
    }
    if (!stopped) fail();
  };
  return { next, stop: () => (stopped = true) };
}

export function attachmentImageAltOf(question: unknown): string {
  return (question as { attachmentImageAlt?: string } | undefined)?.attachmentImageAlt?.trim() ?? "";
}

const HOLDER_ATTR = "data-fb-attachment-image";
const watched = new WeakMap<Question, HTMLElement>();

const loaders = new WeakMap<HTMLElement, { stop: () => void }[]>();

function paintItem(question: Question, item: AttachmentImageItem, stops: { stop: () => void }[]): HTMLElement {
  const figure = document.createElement("figure");
  figure.className = "fb-attachment-image__item";
  const img = document.createElement("img");
  img.alt = item.alt;
  img.loading = "lazy";
  img.decoding = "async";
  const fail = () => {
    // Say so rather than vanish: a wrong or private address is otherwise invisible
    console.warn("[vue3-survey-builder] attachment failed to load:", item.sources);
    const note = document.createElement("p");
    note.className = "fb-attachment-image__error";
    note.textContent = String((question.survey as { locale?: string } | undefined)?.locale ?? "").startsWith("fa")
      ? "پیوست بارگذاری نشد"
      : "The attachment could not be loaded";
    img.replaceWith(note);
  };
  const loader = attachmentLoader(item.sources, (src) => (img.src = src), fail);
  stops.push(loader);
  img.addEventListener("error", () => void loader.next());
  figure.appendChild(img);
  if (item.caption) {
    const caption = document.createElement("figcaption");
    caption.textContent = item.caption;
    figure.appendChild(caption);
  }
  void loader.next();
  return figure;
}

const FILES_ATTR = "data-fb-attachment-files";
const HEADING_ATTR = "data-fb-attachment-heading";

const ICON_OPEN =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 4h6v6m0-6-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';
const ICON_DOWNLOAD =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></svg>';

function paintFiles(question: Question, files: AttachmentFileItem[]): HTMLElement {
  const words = attachmentFileStrings((question.survey as { locale?: string } | undefined)?.locale);
  const list = document.createElement("ul");
  list.setAttribute(FILES_ATTR, "");
  list.className = "fb-attachment-files";
  for (const file of files) {
    const canOpen = attachmentFileCanOpen(file.name);
    const label = attachmentFileLabel(file);
    const item = document.createElement("li");
    item.className = "fb-attachment-file";
    const meta = document.createElement("span");
    meta.className = "fb-attachment-file__meta";
    meta.textContent = label.meta;
    const act = async (mode: "open" | "download") => {
      item.classList.remove("fb-attachment-file--failed");
      meta.textContent = label.meta;
      if (!(await actOnAttachmentFile(file, mode))) {
        item.classList.add("fb-attachment-file--failed");
        meta.textContent = words.failed;
        console.warn("[vue3-survey-builder] attachment failed to open:", file.sources);
      }
    };
    // The row itself does what the file allows best: show it, or save it
    const main = document.createElement("button");
    main.type = "button";
    main.className = "fb-attachment-file__main";
    main.setAttribute("aria-label", `${canOpen ? words.open : words.download}: ${label.title}`);
    main.addEventListener("click", () => void act(canOpen ? "open" : "download"));
    const badge = document.createElement("span");
    badge.className = `fb-attachment-file__badge fb-attachment-file__badge--${attachmentFileKind(file.name)}`;
    badge.textContent = attachmentFileBadge(file.name);
    badge.setAttribute("aria-hidden", "true");
    const text = document.createElement("span");
    text.className = "fb-attachment-file__text";
    const title = document.createElement("span");
    title.className = "fb-attachment-file__title";
    title.dir = label.titleDir;
    title.textContent = label.title;
    text.append(title, meta);
    main.append(badge, text);
    item.appendChild(main);
    const hint = document.createElement("span");
    hint.className = "fb-attachment-file__hint";
    hint.setAttribute("aria-hidden", "true");
    hint.innerHTML = canOpen ? ICON_OPEN : ICON_DOWNLOAD;
    main.appendChild(hint);
    // A file that can be shown also keeps its own button to save it
    if (canOpen) {
      const download = document.createElement("button");
      download.type = "button";
      download.className = "fb-attachment-file__action";
      download.title = words.download;
      download.setAttribute("aria-label", `${words.download}: ${label.title}`);
      download.innerHTML = ICON_DOWNLOAD;
      download.addEventListener("click", () => void act("download"));
      item.appendChild(download);
    }
    list.appendChild(item);
  }
  return list;
}

function paint(question: Question, root: HTMLElement) {
  root.querySelector(`[${HOLDER_ATTR}]`)?.remove();
  root.querySelector(`[${FILES_ATTR}]`)?.remove();
  root.querySelectorAll(`[${HEADING_ATTR}]`).forEach((el) => el.remove());
  loaders.get(root)?.forEach((loader) => loader.stop());
  loaders.delete(root);
  const items = attachmentImagesOf(question);
  const files = attachmentFilesOf(question);
  const parts: HTMLElement[] = [];
  if (items.length) {
    const holder = document.createElement("div");
    holder.setAttribute(HOLDER_ATTR, "");
    holder.className = "fb-attachment-image";
    if (items.length > 1) holder.classList.add("fb-attachment-image--gallery");
    const stops: { stop: () => void }[] = [];
    loaders.set(root, stops);
    items.forEach((item) => holder.appendChild(paintItem(question, item, stops)));
    parts.push(holder);
  }
  if (files.length) parts.push(paintFiles(question, files));
  if (!parts.length) return;
  // With both kinds, each group is named; a lone group needs no label
  const nodes: HTMLElement[] = [];
  const words = attachmentFileStrings((question.survey as { locale?: string } | undefined)?.locale);
  const names = [words.images, words.documents];
  parts.forEach((part, i) => {
    if (parts.length > 1) {
      const heading = document.createElement("p");
      heading.className = "fb-attachment-heading";
      heading.setAttribute(HEADING_ATTR, "");
      heading.textContent = names[i]!;
      nodes.push(heading);
    }
    nodes.push(part);
  });
  // Between the title/description and the answer
  const header = root.querySelector(".sd-question__header");
  if (header?.parentElement) header.after(...nodes);
  else root.querySelector(".sd-question__content")?.prepend(...nodes);
}

let registered = false;

/**
 * A picture that helps answer a question (a body diagram, a pain scale, a sample), kept in the
 * question's `attachmentImage` and described by `attachmentImageAlt`. The designer edits it with
 * SurveyJS's file field, which uploads through the creator's `onUploadFile`. Classic mode draws it
 * here, chat mode in its own bubble. Idempotent, so both entries can call it.
 */
export default function registerAttachments(): void {
  if (registered) return;
  registered = true;

  Serializer.addProperty("question", {
    name: "attachmentImage",
    displayName: "Attachment image",
    type: "file",
    category: "attachments",
    // Superseded by the gallery: shown only on a question that already has one, so it can be kept or cleared
    visibleIf: (obj: { attachmentImage?: string }) => !!obj?.attachmentImage,
    visibleIndex: 4,
  });
  Serializer.addProperty("question", {
    name: "attachments",
    displayName: "Attachments",
    type: "imageitemvalue[]",
    category: "attachments",
    visibleIndex: 3,
  });
  // A document of the gallery is an item that also keeps its file's name, type and size
  for (const prop of [{ name: "fileName" }, { name: "fileType" }, { name: "fileSize:number" }]) {
    Serializer.addProperty("imageitemvalue", { ...prop, visible: false });
  }
  Serializer.addProperty("question", {
    name: "attachmentImageAlt",
    displayName: "Attachment image description",
    type: "text",
    category: "attachments",
    visibleIf: (obj: { attachmentImage?: string }) => !!obj?.attachmentImage,
    visibleIndex: 5,
  });

  const proto = Question.prototype as unknown as { afterRender: (el: HTMLElement) => void };
  const afterRender = proto.afterRender;
  proto.afterRender = function (this: Question, el: HTMLElement) {
    afterRender.call(this, el);
    if (!el || typeof document === "undefined") return;
    watched.set(this, el);
    paint(this, el);
    const repaint = () => {
      const root = watched.get(this);
      if (root?.isConnected) paint(this, root);
    };
    this.registerFunctionOnPropertyValueChanged("attachmentImage", repaint, "fb-attachment-image");
    this.registerFunctionOnPropertyValueChanged("attachmentImageAlt", repaint, "fb-attachment-image-alt");
    this.registerFunctionOnPropertyValueChanged("attachments", repaint, "fb-attachment-images");
  };
}

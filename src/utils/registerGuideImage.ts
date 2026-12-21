import { Question, Serializer } from "survey-core";
import { safeImageSrc } from "./resultContent";
import { resolveGuideSources } from "./guideResolver";
import {
  guideFileBadge,
  guideFileItemsOf,
  guideFileKind,
  guideFileCanOpen,
  guideFileLabel,
  guideFileStrings,
  actOnGuideFile,
  type GuideFileItem,
} from "./guideFiles";
export { setGuideImageResolver } from "./guideResolver";
export type { GuideImageResolver, GuideImageSource } from "./guideResolver";
import type { GuideImageSource } from "./guideResolver";

export function guideImageSourcesOfValue(value: string | undefined): GuideImageSource[] {
  return resolveGuideSources(value, safeImageSrc);
}

/** The sources to try for a question's single guide image, in order; unsafe addresses are dropped. */
export function guideImageSourcesOf(question: unknown): GuideImageSource[] {
  return guideImageSourcesOfValue((question as { guideImage?: string } | undefined)?.guideImage);
}

/** One picture of a question's guide: where to load it from, its description and its caption. */
export type GuideImageItem = { sources: GuideImageSource[]; alt: string; caption: string };

/** Every guide picture of a question: the single guide image first, then its gallery, in order. */
export function guideImageItemsOf(question: unknown): GuideImageItem[] {
  const items: GuideImageItem[] = [];
  const single = guideImageSourcesOf(question);
  if (single.length) items.push({ sources: single, alt: guideImageAltOf(question), caption: "" });
  type GalleryItem = { imageLink?: string; text?: string; fileName?: string; locText?: { pureText: string } };
  const gallery = (question as { guideImages?: GalleryItem[] } | undefined)?.guideImages ?? [];
  for (const item of gallery) {
    // A document of the gallery is drawn as a file, not as a picture
    if (item?.fileName) continue;
    const sources = guideImageSourcesOfValue(item?.imageLink);
    // `text` falls back to the item's value when no caption was typed; the caption itself does not
    const text = (item?.locText ? item.locText.pureText : (item?.text ?? "")).trim();
    if (sources.length) items.push({ sources, alt: text, caption: text });
  }
  return items;
}

/** The first address of a question's guide image when it is a plain one; "" otherwise. */
export function guideImageOf(question: unknown): string {
  const first = guideImageSourcesOf(question)[0];
  return typeof first === "string" ? (safeImageSrc(first) ?? "") : "";
}

/**
 * Walks `sources` for an image: `next()` shows the first that gives a safe address, and is called
 * again each time the shown one fails to load. `fail` runs when they are used up.
 */
export function guideImageLoader(sources: GuideImageSource[], show: (src: string) => void, fail: () => void) {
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

export function guideImageAltOf(question: unknown): string {
  return (question as { guideImageAlt?: string } | undefined)?.guideImageAlt?.trim() ?? "";
}

const HOLDER_ATTR = "data-fb-guide-image";
const watched = new WeakMap<Question, HTMLElement>();

const loaders = new WeakMap<HTMLElement, { stop: () => void }[]>();

function paintItem(question: Question, item: GuideImageItem, stops: { stop: () => void }[]): HTMLElement {
  const figure = document.createElement("figure");
  figure.className = "fb-guide-image__item";
  const img = document.createElement("img");
  img.alt = item.alt;
  img.loading = "lazy";
  img.decoding = "async";
  const fail = () => {
    // Say so rather than vanish: a wrong or private address is otherwise invisible
    console.warn("[vue3-survey-builder] guide image failed to load:", item.sources);
    const note = document.createElement("p");
    note.className = "fb-guide-image__error";
    note.textContent = String((question.survey as { locale?: string } | undefined)?.locale ?? "").startsWith("fa")
      ? "تصویر راهنما بارگذاری نشد"
      : "The guide image could not be loaded";
    img.replaceWith(note);
  };
  const loader = guideImageLoader(item.sources, (src) => (img.src = src), fail);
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

const FILES_ATTR = "data-fb-guide-files";
const HEADING_ATTR = "data-fb-guide-heading";

const ICON_OPEN =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 4h6v6m0-6-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';
const ICON_DOWNLOAD =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></svg>';

function paintFiles(question: Question, files: GuideFileItem[]): HTMLElement {
  const words = guideFileStrings((question.survey as { locale?: string } | undefined)?.locale);
  const list = document.createElement("ul");
  list.setAttribute(FILES_ATTR, "");
  list.className = "fb-guide-files";
  for (const file of files) {
    const canOpen = guideFileCanOpen(file.name);
    const label = guideFileLabel(file);
    const item = document.createElement("li");
    item.className = "fb-guide-file";
    const meta = document.createElement("span");
    meta.className = "fb-guide-file__meta";
    meta.textContent = label.meta;
    const act = async (mode: "open" | "download") => {
      item.classList.remove("fb-guide-file--failed");
      meta.textContent = label.meta;
      if (!(await actOnGuideFile(file, mode))) {
        item.classList.add("fb-guide-file--failed");
        meta.textContent = words.failed;
        console.warn("[vue3-survey-builder] guide file failed to open:", file.sources);
      }
    };
    // The row itself does what the file allows best: show it, or save it
    const main = document.createElement("button");
    main.type = "button";
    main.className = "fb-guide-file__main";
    main.setAttribute("aria-label", `${canOpen ? words.open : words.download}: ${label.title}`);
    main.addEventListener("click", () => void act(canOpen ? "open" : "download"));
    const badge = document.createElement("span");
    badge.className = `fb-guide-file__badge fb-guide-file__badge--${guideFileKind(file.name)}`;
    badge.textContent = guideFileBadge(file.name);
    badge.setAttribute("aria-hidden", "true");
    const text = document.createElement("span");
    text.className = "fb-guide-file__text";
    const title = document.createElement("span");
    title.className = "fb-guide-file__title";
    title.dir = label.titleDir;
    title.textContent = label.title;
    text.append(title, meta);
    main.append(badge, text);
    item.appendChild(main);
    const hint = document.createElement("span");
    hint.className = "fb-guide-file__hint";
    hint.setAttribute("aria-hidden", "true");
    hint.innerHTML = canOpen ? ICON_OPEN : ICON_DOWNLOAD;
    main.appendChild(hint);
    // A file that can be shown also keeps its own button to save it
    if (canOpen) {
      const download = document.createElement("button");
      download.type = "button";
      download.className = "fb-guide-file__action";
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
  const items = guideImageItemsOf(question);
  const files = guideFileItemsOf(question);
  const parts: HTMLElement[] = [];
  if (items.length) {
    const holder = document.createElement("div");
    holder.setAttribute(HOLDER_ATTR, "");
    holder.className = "fb-guide-image";
    if (items.length > 1) holder.classList.add("fb-guide-image--gallery");
    const stops: { stop: () => void }[] = [];
    loaders.set(root, stops);
    items.forEach((item) => holder.appendChild(paintItem(question, item, stops)));
    parts.push(holder);
  }
  if (files.length) parts.push(paintFiles(question, files));
  if (!parts.length) return;
  // With both kinds, each group is named; a lone group needs no label
  const nodes: HTMLElement[] = [];
  const words = guideFileStrings((question.survey as { locale?: string } | undefined)?.locale);
  const names = [words.images, words.documents];
  parts.forEach((part, i) => {
    if (parts.length > 1) {
      const heading = document.createElement("p");
      heading.className = "fb-guide-heading";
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
 * question's `guideImage` and described by `guideImageAlt`. The designer edits it with
 * SurveyJS's file field, which uploads through the creator's `onUploadFile`. Classic mode draws it
 * here, chat mode in its own bubble. Idempotent, so both entries can call it.
 */
export default function registerGuideImage(): void {
  if (registered) return;
  registered = true;

  Serializer.addProperty("question", {
    name: "guideImage",
    displayName: "Guide image",
    type: "file",
    category: "guideImages",
    // Superseded by the gallery: shown only on a question that already has one, so it can be kept or cleared
    visibleIf: (obj: { guideImage?: string }) => !!obj?.guideImage,
    visibleIndex: 4,
  });
  Serializer.addProperty("question", {
    name: "guideImages",
    displayName: "Guide image gallery",
    type: "imageitemvalue[]",
    category: "guideImages",
    visibleIndex: 3,
  });
  // A document of the gallery is an item that also keeps its file's name, type and size
  for (const prop of [{ name: "fileName" }, { name: "fileType" }, { name: "fileSize:number" }]) {
    Serializer.addProperty("imageitemvalue", { ...prop, visible: false });
  }
  Serializer.addProperty("question", {
    name: "guideImageAlt",
    displayName: "Guide image description",
    type: "text",
    category: "guideImages",
    visibleIf: (obj: { guideImage?: string }) => !!obj?.guideImage,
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
    this.registerFunctionOnPropertyValueChanged("guideImage", repaint, "fb-guide-image");
    this.registerFunctionOnPropertyValueChanged("guideImageAlt", repaint, "fb-guide-image-alt");
    this.registerFunctionOnPropertyValueChanged("guideImages", repaint, "fb-guide-images");
  };
}

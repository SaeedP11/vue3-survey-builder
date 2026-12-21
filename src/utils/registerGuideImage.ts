import { Question, Serializer } from "survey-core";
import { safeImageSrc } from "./resultContent";
import { resolveGuideSources } from "./guideResolver";
import {
  guideFileBadge,
  guideFileHref,
  guideFileItemsOf,
  guideFileKind,
  guideFileLabel,
  onGuideFileClick,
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

function paintFiles(files: GuideFileItem[]): HTMLElement {
  const list = document.createElement("ul");
  list.setAttribute(FILES_ATTR, "");
  list.className = "fb-guide-files";
  for (const file of files) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.className = "fb-guide-file";
    link.rel = "noopener noreferrer";
    const href = guideFileHref(file.sources);
    if (href) {
      link.href = href;
      if (/^(blob|data):/i.test(href)) link.download = file.name;
      else link.target = "_blank";
    }
    link.addEventListener("click", (event) => onGuideFileClick(event, file));
    const badge = document.createElement("span");
    badge.className = `fb-guide-file__badge fb-guide-file__badge--${guideFileKind(file.name)}`;
    badge.textContent = guideFileBadge(file.name);
    badge.setAttribute("aria-hidden", "true");
    const text = document.createElement("span");
    text.className = "fb-guide-file__text";
    const label = guideFileLabel(file);
    const title = document.createElement("span");
    title.className = "fb-guide-file__title";
    title.textContent = label.title;
    title.dir = "auto";
    text.appendChild(title);
    if (label.meta) {
      const meta = document.createElement("span");
      meta.className = "fb-guide-file__meta";
      meta.textContent = label.meta;
      meta.dir = "auto";
      text.appendChild(meta);
    }
    link.append(badge, text);
    item.appendChild(link);
    list.appendChild(item);
  }
  return list;
}

function paint(question: Question, root: HTMLElement) {
  root.querySelector(`[${HOLDER_ATTR}]`)?.remove();
  root.querySelector(`[${FILES_ATTR}]`)?.remove();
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
  if (files.length) parts.push(paintFiles(files));
  if (!parts.length) return;
  // Between the title/description and the answer
  const header = root.querySelector(".sd-question__header");
  if (header?.parentElement) header.after(...parts);
  else root.querySelector(".sd-question__content")?.prepend(...parts);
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

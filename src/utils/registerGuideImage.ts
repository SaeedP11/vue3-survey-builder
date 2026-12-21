import { Question, Serializer } from "survey-core";
import { SurveyQuestionEditorDefinition } from "survey-creator-core";
import { safeImageSrc } from "./resultContent";

/**
 * One way to load a guide image: an address, or a function that fetches it and gives back an
 * address (a `blob:` URL of a download that needs the host's own request, say).
 */
export type GuideImageSource = string | (() => Promise<string | undefined | null>);

/**
 * Turns what a question stores in `guideImage` into the sources to load it from, best first. A
 * host that keeps files behind its own download (a file id, a token that changes) sets one with
 * `setGuideImageResolver`; without it the stored value is the address.
 */
export type GuideImageResolver = (value: string) => GuideImageSource | GuideImageSource[] | undefined | null;

let resolver: GuideImageResolver | undefined;

export function setGuideImageResolver(next?: GuideImageResolver): void {
  resolver = next;
}

function sourcesOfValue(value: string | undefined): GuideImageSource[] {
  const stored = value?.trim();
  if (!stored) return [];
  const resolved = resolver ? [resolver(stored) ?? []].flat() : [];
  const sources = (resolved.length ? resolved : [stored]).filter(
    (source) => typeof source === "function" || !!safeImageSrc(source),
  );
  return [...new Set(sources)];
}

/** The sources to try for a question's single guide image, in order; unsafe addresses are dropped. */
export function guideImageSourcesOf(question: unknown): GuideImageSource[] {
  return sourcesOfValue((question as { guideImage?: string } | undefined)?.guideImage);
}

/** One picture of a question's guide: where to load it from, its description and its caption. */
export type GuideImageItem = { sources: GuideImageSource[]; alt: string; caption: string };

/** Every guide picture of a question: the single guide image first, then its gallery, in order. */
export function guideImageItemsOf(question: unknown): GuideImageItem[] {
  const items: GuideImageItem[] = [];
  const single = guideImageSourcesOf(question);
  if (single.length) items.push({ sources: single, alt: guideImageAltOf(question), caption: "" });
  type GalleryItem = { imageLink?: string; text?: string; locText?: { pureText: string } };
  const gallery = (question as { guideImages?: GalleryItem[] } | undefined)?.guideImages ?? [];
  for (const item of gallery) {
    const sources = sourcesOfValue(item?.imageLink);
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

function paint(question: Question, root: HTMLElement) {
  root.querySelector(`[${HOLDER_ATTR}]`)?.remove();
  loaders.get(root)?.forEach((loader) => loader.stop());
  loaders.delete(root);
  const items = guideImageItemsOf(question);
  if (!items.length) return;
  const holder = document.createElement("div");
  holder.setAttribute(HOLDER_ATTR, "");
  holder.className = "fb-guide-image";
  if (items.length > 1) holder.classList.add("fb-guide-image--gallery");
  const stops: { stop: () => void }[] = [];
  loaders.set(root, stops);
  items.forEach((item) => holder.appendChild(paintItem(question, item, stops)));
  // Between the title/description and the answer
  const header = root.querySelector(".sd-question__header");
  if (header?.parentElement) header.after(holder);
  else root.querySelector(".sd-question__content")?.prepend(holder);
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
  Serializer.addProperty("question", {
    name: "guideImageAlt",
    displayName: "Guide image description",
    type: "text",
    category: "guideImages",
    visibleIf: (obj: { guideImage?: string }) => !!obj?.guideImage,
    visibleIndex: 5,
  });

  // The gallery's list shows a picture and its description, not every property of an image item.
  // The creator looks the columns up as `<question type>@guideImages`, so each type needs its entry.
  const definition = SurveyQuestionEditorDefinition.definition as Record<string, unknown>;
  const types = ["question", ...Serializer.getChildrenClasses("question", true).map((cls) => cls.name)];
  for (const type of types) definition[`${type}@guideImages`] = { properties: [{ name: "imageLink" }, { name: "text" }] };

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

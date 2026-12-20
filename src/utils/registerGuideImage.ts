import { Question, Serializer } from "survey-core";
import { safeImageSrc } from "./resultContent";

/** The address of a question's guide image, or "" when it has none or the address is not safe. */
export function guideImageOf(question: unknown): string {
  return safeImageSrc((question as { guideImage?: string } | undefined)?.guideImage) ?? "";
}

export function guideImageAltOf(question: unknown): string {
  return (question as { guideImageAlt?: string } | undefined)?.guideImageAlt?.trim() ?? "";
}

const HOLDER_ATTR = "data-fb-guide-image";
const watched = new WeakMap<Question, HTMLElement>();

function paint(question: Question, root: HTMLElement) {
  root.querySelector(`[${HOLDER_ATTR}]`)?.remove();
  const src = guideImageOf(question);
  if (!src) return;
  const figure = document.createElement("figure");
  figure.setAttribute(HOLDER_ATTR, "");
  figure.className = "fb-guide-image";
  const img = document.createElement("img");
  img.src = src;
  img.alt = guideImageAltOf(question);
  img.loading = "lazy";
  img.decoding = "async";
  img.addEventListener("error", () => figure.remove());
  figure.appendChild(img);
  // Between the title/description and the answer
  const header = root.querySelector(".sd-question__header");
  if (header?.parentElement) header.after(figure);
  else root.querySelector(".sd-question__content")?.prepend(figure);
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
    category: "general",
    visibleIndex: 3,
  });
  Serializer.addProperty("question", {
    name: "guideImageAlt",
    displayName: "Guide image description",
    type: "text",
    category: "general",
    visibleIf: (obj: { guideImage?: string }) => !!obj?.guideImage,
    visibleIndex: 4,
  });

  const proto = Question.prototype as unknown as { afterRenderQuestionElement: (el: HTMLElement) => void };
  const afterRender = proto.afterRenderQuestionElement;
  proto.afterRenderQuestionElement = function (this: Question, el: HTMLElement) {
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
  };
}

import { Model, Serializer, type Question } from "survey-core";
import { describe, expect, test } from "vitest";
import registerGuideImage, { guideImageOf } from "../../src/utils/registerGuideImage.ts";

registerGuideImage();

const survey = (question: object) => new Model({ elements: [{ type: "text", name: "q", ...question }] });
const render = (q: Question) => {
  const root = document.createElement("div");
  root.innerHTML = '<div class="sd-question__header">Title</div><div class="sd-question__content"></div>';
  document.body.appendChild(root);
  q.afterRenderQuestionElement(root);
  return root;
};

describe("guide image", () => {
  test("is a serializable file property of every question", () => {
    const prop = Serializer.findProperty("question", "guideImage");
    expect(prop?.type).toBe("file");
    expect(prop?.isSerializable).toBe(true);
    expect(Serializer.findProperty("checkbox", "guideImageAlt")).toBeTruthy();
  });

  test("round-trips through the JSON", () => {
    const q = survey({ guideImage: "https://cdn.example/a.png", guideImageAlt: "Body map" }).getQuestionByName("q");
    expect(q.toJSON()).toMatchObject({ guideImage: "https://cdn.example/a.png", guideImageAlt: "Body map" });
  });

  test("an unsafe address is not drawn", () => {
    expect(guideImageOf({ guideImage: "javascript:alert(1)" })).toBe("");
    expect(guideImageOf({ guideImage: "https://cdn.example/a.png" })).toBe("https://cdn.example/a.png");
  });

  test("classic mode draws it between the title and the answer, and follows edits", () => {
    const q = survey({ guideImage: "https://cdn.example/a.png", guideImageAlt: "Body map" }).getQuestionByName("q");
    const root = render(q);
    const img = root.querySelector<HTMLImageElement>("[data-fb-guide-image] img");
    expect(img?.getAttribute("src")).toBe("https://cdn.example/a.png");
    expect(img?.alt).toBe("Body map");
    expect(root.querySelector(".sd-question__header")?.nextElementSibling?.hasAttribute("data-fb-guide-image")).toBe(true);

    (q as unknown as { guideImage: string }).guideImage = "https://cdn.example/b.png";
    expect(root.querySelectorAll("[data-fb-guide-image]")).toHaveLength(1);
    expect(root.querySelector("img")?.getAttribute("src")).toBe("https://cdn.example/b.png");
  });

  test("a question without one draws nothing", () => {
    expect(render(survey({}).getQuestionByName("q")).querySelector("[data-fb-guide-image]")).toBeNull();
  });
});

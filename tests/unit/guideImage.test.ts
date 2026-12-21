import { Model, Serializer, type Question } from "survey-core";
import { afterEach, describe, expect, test } from "vitest";
import registerGuideImage, { guideImageItemsOf, guideImageOf, guideImageSourcesOf, setGuideImageResolver, type GuideImageSource } from "../../src/utils/registerGuideImage.ts";

registerGuideImage();

const flush = () => new Promise((resolve) => setTimeout(resolve));
const survey = (question: object) => new Model({ elements: [{ type: "text", name: "q", ...question }] });
const render = (q: Question) => {
  const root = document.createElement("div");
  root.innerHTML = '<div class="sd-question__header">Title</div><div class="sd-question__content"></div>';
  document.body.appendChild(root);
  q.afterRender(root);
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

  describe("with a resolver", () => {
    afterEach(() => setGuideImageResolver(undefined));

    test("turns a stored id into the addresses to try, dropping unsafe ones", () => {
      setGuideImageResolver((id) => [`https://files.example/${id}`, "javascript:alert(1)", `https://files.example/${id}`]);
      expect(guideImageSourcesOf({ guideImage: "abc" })).toEqual(["https://files.example/abc"]);
      expect(guideImageSourcesOf({ guideImage: "" })).toEqual([]);
    });

    test("uses the stored value when the resolver has nothing", () => {
      setGuideImageResolver(() => undefined);
      expect(guideImageOf({ guideImage: "https://cdn.example/a.png" })).toBe("https://cdn.example/a.png");
    });

    test("moves on to the next address when one fails, then shows the note", async () => {
      setGuideImageResolver((id) => [`https://one.example/${id}`, `https://two.example/${id}`]);
      const q = survey({ guideImage: "abc" }).getQuestionByName("q");
      const img = render(q).querySelector<HTMLImageElement>("[data-fb-guide-image] img")!;
      await flush();
      expect(img.getAttribute("src")).toBe("https://one.example/abc");
      img.dispatchEvent(new Event("error"));
      await flush();
      expect(img.getAttribute("src")).toBe("https://two.example/abc");
      img.dispatchEvent(new Event("error"));
      await flush();
      expect(document.querySelector(".fb-guide-image__error")).toBeTruthy();
    });

    test("a source can fetch the image itself, and a failed fetch falls through to the next", async () => {
      const sources: GuideImageSource[] = [async () => { throw new Error("401"); }, async () => "blob:https://app.example/1", "https://two.example/x"];
      setGuideImageResolver(() => sources);
      const q = survey({ guideImage: "abc" }).getQuestionByName("q");
      const img = render(q).querySelector<HTMLImageElement>("[data-fb-guide-image] img")!;
      await flush();
      expect(img.getAttribute("src")).toBe("blob:https://app.example/1");
    });
  });

  describe("gallery", () => {
    const gallery = [
      { value: "a", imageLink: "https://cdn.example/a.png", text: "Front" },
      { value: "b", imageLink: "https://cdn.example/b.png" },
      { value: "c", imageLink: "javascript:alert(1)", text: "Bad" },
    ];

    test("is a serializable list property that round-trips", () => {
      expect(Serializer.findProperty("question", "guideImages")?.type).toBe("imageitemvalue[]");
      const q = survey({ guideImages: gallery }).getQuestionByName("q");
      expect(q.toJSON().guideImages).toHaveLength(3);
      expect(q.toJSON().guideImages[0]).toMatchObject({ imageLink: "https://cdn.example/a.png", text: "Front" });
    });

    test("lists the single image first, then the gallery with its captions, dropping unsafe ones", () => {
      const q = survey({ guideImage: "https://cdn.example/one.png", guideImageAlt: "Body map", guideImages: gallery }).getQuestionByName("q");
      const items = guideImageItemsOf(q);
      expect(items.map((item) => item.sources)).toEqual([
        ["https://cdn.example/one.png"],
        ["https://cdn.example/a.png"],
        ["https://cdn.example/b.png"],
      ]);
      expect(items.map((item) => item.caption)).toEqual(["", "Front", ""]);
      expect(items[0]!.alt).toBe("Body map");
    });

    test("a gallery alone is drawn, each picture with its caption, and follows edits", async () => {
      const q = survey({ guideImages: gallery }).getQuestionByName("q");
      const root = render(q);
      await flush();
      const holder = root.querySelector("[data-fb-guide-image]")!;
      expect(holder.classList.contains("fb-guide-image--gallery")).toBe(true);
      expect(holder.querySelectorAll("img")).toHaveLength(2);
      expect(holder.querySelector("figcaption")?.textContent).toBe("Front");
      (q as unknown as { guideImages: unknown[] }).guideImages.splice(0, 1);
      await flush();
      expect(root.querySelectorAll("[data-fb-guide-image] img")).toHaveLength(1);
    });

    test("every picture goes through the resolver", () => {
      setGuideImageResolver((id) => `https://files.example/${id}`);
      const q = survey({ guideImage: "one", guideImages: [{ value: "a", imageLink: "two" }] }).getQuestionByName("q");
      expect(guideImageItemsOf(q).map((item) => item.sources[0])).toEqual(["https://files.example/one", "https://files.example/two"]);
      setGuideImageResolver(undefined);
    });
  });
});

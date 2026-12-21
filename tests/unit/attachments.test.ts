import { Model, Serializer, type Question } from "survey-core";
import { afterEach, describe, expect, test } from "vitest";
import registerAttachments, { attachmentImagesOf, attachmentImageOf, attachmentSourcesOf, setAttachmentResolver, type AttachmentSource } from "../../src/utils/registerAttachments.ts";

registerAttachments();

const flush = () => new Promise((resolve) => setTimeout(resolve));
const survey = (question: object) => new Model({ elements: [{ type: "text", name: "q", ...question }] });
const render = (q: Question) => {
  const root = document.createElement("div");
  root.innerHTML = '<div class="sd-question__header">Title</div><div class="sd-question__content"></div>';
  document.body.appendChild(root);
  q.afterRender(root);
  return root;
};

describe("attachment image", () => {
  test("is a serializable file property of every question", () => {
    const prop = Serializer.findProperty("question", "attachmentImage");
    expect(prop?.type).toBe("file");
    expect(prop?.isSerializable).toBe(true);
    expect(Serializer.findProperty("checkbox", "attachmentImageAlt")).toBeTruthy();
  });

  test("round-trips through the JSON", () => {
    const q = survey({ attachmentImage: "https://cdn.example/a.png", attachmentImageAlt: "Body map" }).getQuestionByName("q");
    expect(q.toJSON()).toMatchObject({ attachmentImage: "https://cdn.example/a.png", attachmentImageAlt: "Body map" });
  });

  test("an unsafe address is not drawn", () => {
    expect(attachmentImageOf({ attachmentImage: "javascript:alert(1)" })).toBe("");
    expect(attachmentImageOf({ attachmentImage: "https://cdn.example/a.png" })).toBe("https://cdn.example/a.png");
  });

  test("classic mode draws it between the title and the answer, and follows edits", () => {
    const q = survey({ attachmentImage: "https://cdn.example/a.png", attachmentImageAlt: "Body map" }).getQuestionByName("q");
    const root = render(q);
    const img = root.querySelector<HTMLImageElement>("[data-fb-attachment-image] img");
    expect(img?.getAttribute("src")).toBe("https://cdn.example/a.png");
    expect(img?.alt).toBe("Body map");
    expect(root.querySelector(".sd-question__header")?.nextElementSibling?.hasAttribute("data-fb-attachment-image")).toBe(true);

    (q as unknown as { attachmentImage: string }).attachmentImage = "https://cdn.example/b.png";
    expect(root.querySelectorAll("[data-fb-attachment-image]")).toHaveLength(1);
    expect(root.querySelector("img")?.getAttribute("src")).toBe("https://cdn.example/b.png");
  });

  test("a question without one draws nothing", () => {
    expect(render(survey({}).getQuestionByName("q")).querySelector("[data-fb-attachment-image]")).toBeNull();
  });

  describe("with a resolver", () => {
    afterEach(() => setAttachmentResolver(undefined));

    test("turns a stored id into the addresses to try, dropping unsafe ones", () => {
      setAttachmentResolver((id) => [`https://files.example/${id}`, "javascript:alert(1)", `https://files.example/${id}`]);
      expect(attachmentSourcesOf({ attachmentImage: "abc" })).toEqual(["https://files.example/abc"]);
      expect(attachmentSourcesOf({ attachmentImage: "" })).toEqual([]);
    });

    test("uses the stored value when the resolver has nothing", () => {
      setAttachmentResolver(() => undefined);
      expect(attachmentImageOf({ attachmentImage: "https://cdn.example/a.png" })).toBe("https://cdn.example/a.png");
    });

    test("moves on to the next address when one fails, then shows the note", async () => {
      setAttachmentResolver((id) => [`https://one.example/${id}`, `https://two.example/${id}`]);
      const q = survey({ attachmentImage: "abc" }).getQuestionByName("q");
      const img = render(q).querySelector<HTMLImageElement>("[data-fb-attachment-image] img")!;
      await flush();
      expect(img.getAttribute("src")).toBe("https://one.example/abc");
      img.dispatchEvent(new Event("error"));
      await flush();
      expect(img.getAttribute("src")).toBe("https://two.example/abc");
      img.dispatchEvent(new Event("error"));
      await flush();
      expect(document.querySelector(".fb-attachment-image__error")).toBeTruthy();
    });

    test("a source can fetch the image itself, and a failed fetch falls through to the next", async () => {
      const sources: AttachmentSource[] = [async () => { throw new Error("401"); }, async () => "blob:https://app.example/1", "https://two.example/x"];
      setAttachmentResolver(() => sources);
      const q = survey({ attachmentImage: "abc" }).getQuestionByName("q");
      const img = render(q).querySelector<HTMLImageElement>("[data-fb-attachment-image] img")!;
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
      expect(Serializer.findProperty("question", "attachments")?.type).toBe("imageitemvalue[]");
      const q = survey({ attachments: gallery }).getQuestionByName("q");
      expect(q.toJSON().attachments).toHaveLength(3);
      expect(q.toJSON().attachments[0]).toMatchObject({ imageLink: "https://cdn.example/a.png", text: "Front" });
    });

    test("lists the single image first, then the gallery with its captions, dropping unsafe ones", () => {
      const q = survey({ attachmentImage: "https://cdn.example/one.png", attachmentImageAlt: "Body map", attachments: gallery }).getQuestionByName("q");
      const items = attachmentImagesOf(q);
      expect(items.map((item) => item.sources)).toEqual([
        ["https://cdn.example/one.png"],
        ["https://cdn.example/a.png"],
        ["https://cdn.example/b.png"],
      ]);
      expect(items.map((item) => item.caption)).toEqual(["", "Front", ""]);
      expect(items[0]!.alt).toBe("Body map");
    });

    test("a gallery alone is drawn, each picture with its caption, and follows edits", async () => {
      const q = survey({ attachments: gallery }).getQuestionByName("q");
      const root = render(q);
      await flush();
      const holder = root.querySelector("[data-fb-attachment-image]")!;
      expect(holder.classList.contains("fb-attachment-image--gallery")).toBe(true);
      expect(holder.querySelectorAll("img")).toHaveLength(2);
      expect(holder.querySelector("figcaption")?.textContent).toBe("Front");
      (q as unknown as { attachments: unknown[] }).attachments.splice(0, 1);
      await flush();
      expect(root.querySelectorAll("[data-fb-attachment-image] img")).toHaveLength(1);
    });

    test("every picture goes through the resolver", () => {
      setAttachmentResolver((id) => `https://files.example/${id}`);
      const q = survey({ attachmentImage: "one", attachments: [{ value: "a", imageLink: "two" }] }).getQuestionByName("q");
      expect(attachmentImagesOf(q).map((item) => item.sources[0])).toEqual(["https://files.example/one", "https://files.example/two"]);
      setAttachmentResolver(undefined);
    });
  });
});

describe("deprecated names", () => {
  test("setGuideImageResolver is the same function as setAttachmentResolver", async () => {
    const entry = await import("../../src/index.ts");
    const runtime = await import("../../src/runtime.ts");
    expect(entry.setGuideImageResolver).toBe(entry.setAttachmentResolver);
    expect(runtime.setGuideImageResolver).toBe(runtime.setAttachmentResolver);
  });
});

import { Model, type Question } from "survey-core";
import { afterEach, describe, expect, test } from "vitest";
import registerGuideImage, { guideImageItemsOf, setGuideImageResolver } from "../../src/utils/registerGuideImage.ts";
import {
  formatFileSize,
  guideFileBadge,
  guideFileItemsOf,
  guideFileKind,
  guideFileLabel,
  isGuideDocument,
  onGuideFileClick,
  safeFileSrc,
} from "../../src/utils/guideFiles.ts";

registerGuideImage();

const survey = (question: object) => new Model({ elements: [{ type: "text", name: "q", ...question }] });
const render = (q: Question) => {
  const root = document.createElement("div");
  root.innerHTML = '<div class="sd-question__header">Title</div><div class="sd-question__content"></div>';
  document.body.appendChild(root);
  q.afterRender(root);
  return root;
};
const gallery = [
  { value: "a", imageLink: "https://cdn.example/a.png", text: "Front" },
  { value: "b", imageLink: "https://cdn.example/form.pdf", text: "Request form", fileName: "form.pdf", fileType: "application/pdf", fileSize: 245760 },
];

afterEach(() => {
  setGuideImageResolver(undefined);
  document.body.innerHTML = "";
});

describe("guide documents", () => {
  test("a gallery item with a file name is a document, not a picture", () => {
    const q = survey({ guideImages: gallery }).getQuestionByName("q");
    expect(guideImageItemsOf(q)).toHaveLength(1);
    expect(guideFileItemsOf(q)).toMatchObject([{ name: "form.pdf", size: 245760, caption: "Request form" }]);
  });

  test("the file's name, type and size round-trip through the JSON", () => {
    const q = survey({ guideImages: gallery }).getQuestionByName("q");
    expect(q.toJSON().guideImages[1]).toMatchObject({ fileName: "form.pdf", fileType: "application/pdf", fileSize: 245760 });
  });

  test("a file goes through the resolver too", () => {
    setGuideImageResolver((id) => `https://files.example/${id}`);
    const q = survey({ guideImages: [{ value: "b", imageLink: "abc", fileName: "f.pdf" }] }).getQuestionByName("q");
    expect(guideFileItemsOf(q)[0]!.sources).toEqual(["https://files.example/abc"]);
  });

  test("classic mode draws a link per document after the pictures", () => {
    const root = render(survey({ guideImages: gallery }).getQuestionByName("q"));
    const link = root.querySelector<HTMLAnchorElement>("[data-fb-guide-files] a.fb-guide-file")!;
    expect(link.href).toBe("https://cdn.example/form.pdf");
    expect(link.target).toBe("_blank");
    expect(link.rel).toContain("noopener");
    expect(link.querySelector(".fb-guide-file__badge")?.textContent).toBe("PDF");
    expect(link.querySelector(".fb-guide-file__title")?.textContent).toBe("Request form");
    expect(link.querySelector(".fb-guide-file__meta")?.textContent).toBe("form.pdf · 240 KB");
    expect(root.querySelectorAll("[data-fb-guide-image] img")).toHaveLength(1);
  });

  test("a blob document is a download under its name", () => {
    const q = survey({ guideImages: [{ value: "b", imageLink: "blob:https://x/1", fileName: "f.docx" }] }).getQuestionByName("q");
    const link = render(q).querySelector<HTMLAnchorElement>("a.fb-guide-file")!;
    expect(link.download).toBe("f.docx");
  });

  test("a document whose address must be fetched resolves on click", async () => {
    setGuideImageResolver(() => [async () => "blob:https://x/9"]);
    const q = survey({ guideImages: [{ value: "b", imageLink: "id", fileName: "f.pdf" }] }).getQuestionByName("q");
    const link = render(q).querySelector<HTMLAnchorElement>("a.fb-guide-file")!;
    expect(link.getAttribute("href")).toBeNull();
    let opened = "";
    link.addEventListener("click", (event) => event.preventDefault());
    document.addEventListener("click", (event) => (opened = (event.target as HTMLAnchorElement).href), { once: true });
    onGuideFileClick({ currentTarget: link, preventDefault() {} } as unknown as Event, guideFileItemsOf(q)[0]!);
    await new Promise((resolve) => setTimeout(resolve));
    expect(opened).toBe("blob:https://x/9");
  });

  test("an unsafe address is not drawn", () => {
    const q = survey({ guideImages: [{ value: "b", imageLink: "javascript:alert(1)", fileName: "f.pdf" }] }).getQuestionByName("q");
    expect(guideFileItemsOf(q)).toHaveLength(0);
    expect(safeFileSrc("data:text/html;base64,AAAA")).toBeUndefined();
    expect(safeFileSrc("data:application/pdf;base64,AAAA")).toBeTruthy();
    expect(safeFileSrc("/files/a.pdf")).toBe("/files/a.pdf");
  });

  test("recognises documents by extension or type", () => {
    expect(isGuideDocument({ name: "a.PDF", type: "" })).toBe(true);
    expect(isGuideDocument({ name: "a", type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" })).toBe(true);
    expect(isGuideDocument({ name: "a.exe", type: "application/x-msdownload" })).toBe(false);
    expect(guideFileKind("a.xlsx")).toBe("excel");
    expect(guideFileBadge("report.docx")).toBe("DOCX");
    expect(formatFileSize(1536)).toBe("2 KB");
    expect(formatFileSize(2 * 1024 * 1024)).toBe("2 MB");
    expect(guideFileLabel({ sources: [], name: "a.pdf", size: 0, caption: "" })).toEqual({ title: "a.pdf", meta: "" });
  });
});

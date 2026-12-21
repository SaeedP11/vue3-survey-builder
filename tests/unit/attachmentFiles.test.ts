import { Model, type Question } from "survey-core";
import { afterEach, describe, expect, test, vi } from "vitest";
import registerAttachments, { attachmentImagesOf, setAttachmentResolver } from "../../src/utils/registerAttachments.ts";
import {
  formatFileSize,
  attachmentFileBadge,
  attachmentFileCanOpen,
  attachmentFilesOf,
  attachmentFileKind,
  attachmentFileLabel,
  isAttachmentDocument,
  actOnAttachmentFile,
  safeFileSrc,
} from "../../src/utils/attachmentFiles.ts";

registerAttachments();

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
  setAttachmentResolver(undefined);
  document.body.innerHTML = "";
});

describe("attachment documents", () => {
  test("a gallery item with a file name is a document, not a picture", () => {
    const q = survey({ attachments: gallery }).getQuestionByName("q");
    expect(attachmentImagesOf(q)).toHaveLength(1);
    expect(attachmentFilesOf(q)).toMatchObject([{ name: "form.pdf", size: 245760, caption: "Request form" }]);
  });

  test("with pictures and documents each group is named; a lone group is not", () => {
    const both = render(survey({ attachments: gallery }).getQuestionByName("q"));
    expect([...both.querySelectorAll("[data-fb-attachment-heading]")].map((el) => el.textContent)).toEqual(["Images", "Documents"]);
    const order = [...both.children].map((el) => el.className);
    expect(order.slice(1, 5)).toEqual(["fb-attachment-heading", "fb-attachment-image", "fb-attachment-heading", "fb-attachment-files"]);
    document.body.innerHTML = "";
    const alone = render(survey({ attachments: [gallery[1]] }).getQuestionByName("q"));
    expect(alone.querySelector("[data-fb-attachment-heading]")).toBeNull();
  });

  test("the file's name, type and size round-trip through the JSON", () => {
    const q = survey({ attachments: gallery }).getQuestionByName("q");
    expect(q.toJSON().attachments[1]).toMatchObject({ fileName: "form.pdf", fileType: "application/pdf", fileSize: 245760 });
  });

  test("a file goes through the resolver too", () => {
    setAttachmentResolver((id) => `https://files.example/${id}`);
    const q = survey({ attachments: [{ value: "b", imageLink: "abc", fileName: "f.pdf" }] }).getQuestionByName("q");
    expect(attachmentFilesOf(q)[0]!.sources).toEqual(["https://files.example/abc"]);
  });

  test("classic mode draws a row per document after the pictures", () => {
    const root = render(survey({ attachments: gallery }).getQuestionByName("q"));
    const row = root.querySelector("[data-fb-attachment-files] li.fb-attachment-file")!;
    expect(row.querySelector(".fb-attachment-file__badge")?.textContent).toBe("PDF");
    expect(row.querySelector(".fb-attachment-file__title")?.textContent).toBe("Request form");
    expect(row.querySelector(".fb-attachment-file__meta")?.textContent).toBe("\u2066form.pdf\u2069 · \u2066240 KB\u2069");
    expect(root.querySelectorAll("[data-fb-attachment-image] img")).toHaveLength(1);
  });

  test("a file a browser can show has Open and Download; another only Download", () => {
    const q = survey({
      attachments: [
        { value: "a", imageLink: "https://x/a.pdf", fileName: "a.pdf" },
        { value: "b", imageLink: "https://x/b.docx", fileName: "b.docx" },
      ],
    }).getQuestionByName("q");
    const [pdf, docx] = [...render(q).querySelectorAll("li.fb-attachment-file")];
    expect(pdf!.querySelector(".fb-attachment-file__main")?.getAttribute("aria-label")).toBe("Open: a.pdf");
    expect(pdf!.querySelector(".fb-attachment-file__action")?.getAttribute("aria-label")).toBe("Download: a.pdf");
    expect(docx!.querySelector(".fb-attachment-file__main")?.getAttribute("aria-label")).toBe("Download: b.docx");
    expect(docx!.querySelector(".fb-attachment-file__action")).toBeNull();
  });

  test("Open shows a web file in a new tab and Download saves it under its name", async () => {
    const clicked: { href: string; target: string; download: string }[] = [];
    const spy = (event: Event) => {
      event.preventDefault();
      const a = event.target as HTMLAnchorElement;
      clicked.push({ href: a.href, target: a.target, download: a.download });
    };
    document.addEventListener("click", spy);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("cors")));
    const file = attachmentFilesOf(survey({ attachments: [{ value: "a", imageLink: "https://x/a.pdf", fileName: "a.pdf" }] }).getQuestionByName("q"))[0]!;
    expect(await actOnAttachmentFile(file, "open")).toBe(true);
    expect(await actOnAttachmentFile(file, "download")).toBe(true);
    document.removeEventListener("click", spy);
    vi.unstubAllGlobals();
    expect(clicked[0]).toMatchObject({ href: "https://x/a.pdf", target: "_blank" });
    expect(clicked[1]).toMatchObject({ href: "https://x/a.pdf", download: "a.pdf" });
  });

  test("a fetched blob is opened under its extension's type", async () => {
    setAttachmentResolver(() => [async () => "blob:https://x/9"]);
    const q = survey({ attachments: [{ value: "b", imageLink: "id", fileName: "f.pdf" }] }).getQuestionByName("q");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ blob: async () => new Blob(["%PDF"], { type: "application/octet-stream" }) }));
    let seen: Blob | undefined;
    const create = vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => ((seen = blob as Blob), "blob:https://x/typed"));
    const hrefs: string[] = [];
    const spy = (event: Event) => (event.preventDefault(), hrefs.push((event.target as HTMLAnchorElement).href));
    document.addEventListener("click", spy);
    expect(await actOnAttachmentFile(attachmentFilesOf(q)[0]!, "open")).toBe(true);
    document.removeEventListener("click", spy);
    create.mockRestore();
    vi.unstubAllGlobals();
    expect(seen?.type).toBe("application/pdf");
    expect(hrefs).toEqual(["blob:https://x/typed"]);
  });

  test("a file that cannot be resolved reports it on its row", async () => {
    setAttachmentResolver(() => [async () => { throw new Error("gone"); }]);
    const q = survey({ attachments: [{ value: "b", imageLink: "id", fileName: "f.docx" }] }).getQuestionByName("q");
    const row = render(q).querySelector("li.fb-attachment-file")!;
    vi.spyOn(console, "warn").mockImplementation(() => {});
    row.querySelector<HTMLButtonElement>(".fb-attachment-file__main")!.click();
    await new Promise((resolve) => setTimeout(resolve));
    expect(row.classList.contains("fb-attachment-file--failed")).toBe(true);
    expect(row.querySelector(".fb-attachment-file__meta")?.textContent).toBe("The file could not be opened");
  });

  test("an unsafe address is not drawn", () => {
    const q = survey({ attachments: [{ value: "b", imageLink: "javascript:alert(1)", fileName: "f.pdf" }] }).getQuestionByName("q");
    expect(attachmentFilesOf(q)).toHaveLength(0);
    expect(safeFileSrc("data:text/html;base64,AAAA")).toBeUndefined();
    expect(safeFileSrc("data:application/pdf;base64,AAAA")).toBeTruthy();
    expect(safeFileSrc("/files/a.pdf")).toBe("/files/a.pdf");
  });

  test("recognises documents by extension or type", () => {
    expect(isAttachmentDocument({ name: "a.PDF", type: "" })).toBe(true);
    expect(isAttachmentDocument({ name: "a", type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" })).toBe(true);
    expect(isAttachmentDocument({ name: "a.exe", type: "application/x-msdownload" })).toBe(false);
    expect(attachmentFileKind("a.xlsx")).toBe("excel");
    expect(attachmentFileCanOpen("a.PDF")).toBe(true);
    expect(attachmentFileCanOpen("a.docx")).toBe(false);
    expect(attachmentFileBadge("report.docx")).toBe("DOCX");
    expect(formatFileSize(1536)).toBe("2 KB");
    expect(formatFileSize(2 * 1024 * 1024)).toBe("2 MB");
    expect(attachmentFileLabel({ sources: [], name: "a.pdf", size: 0, caption: "" })).toEqual({ title: "a.pdf", titleDir: "ltr", meta: "" });
    // a file name and a size keep their own order inside a Persian line
    expect(attachmentFileLabel({ sources: [], name: "گزارش.docx", size: 1024, caption: "نامه" })).toEqual({
      title: "نامه",
      titleDir: "auto",
      meta: "\u2066گزارش.docx\u2069 · \u20661 KB\u2069",
    });
  });
});

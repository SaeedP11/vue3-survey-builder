import { expect, test } from "./fixtures.ts";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAIAAAADnC86AAAAL0lEQVR4nO3NMQ0AAAgDsEmbfxVIwQQJT5P+zbQvIhaLxWKxWCwWi8VisVgsFt9ZnfOYeefP9BkAAAAASUVORK5CYII=";

test("a question's attachment image shows in the designer", async ({ playground, page }) => {
  await playground.tab("JSON");
  await playground
    .jsonEditor()
    .fill(JSON.stringify({ elements: [{ type: "text", name: "q1", title: "Q one", attachmentImage: PNG, attachmentImageAlt: "Body map" }] }));
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.locator(".svc-creator")).toContainText("Q one");

  const image = page.locator("[data-fb-attachment-image] img");
  await expect(image).toHaveCount(1);
  await expect(image).toHaveAttribute("alt", "Body map");

});

test("a gallery of attachments shows in the designer, with captions", async ({ playground, page }) => {
  await playground.tab("JSON");
  await playground.jsonEditor().fill(
    JSON.stringify({
      elements: [
        {
          type: "text",
          name: "q1",
          title: "Q one",
          attachments: [
            { value: "a", imageLink: PNG, text: "Front" },
            { value: "b", imageLink: PNG, text: "Back" },
          ],
        },
      ],
    }),
  );
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.locator("[data-fb-attachment-image] img")).toHaveCount(2);
  await expect(page.locator("[data-fb-attachment-image] figcaption")).toHaveText(["Front", "Back"]);
});

test("pictures are added, described, reordered and removed in the Images & files tab", async ({ playground, page }) => {
  await playground.tab("JSON");
  await playground.jsonEditor().fill(JSON.stringify({ elements: [{ type: "text", name: "q1", title: "Q one" }] }));
  await page.getByRole("button", { name: "Apply" }).click();
  await page.locator(".svc-question__content").first().click();
  await page.locator(".svc-question__content-actions").getByTitle(/open settings/i).first().click();
  // The sidebar focuses its first field when its expand animation ends, which would flip the tab back
  await expect(page.getByRole("textbox", { name: "Question name" })).toBeFocused();
  await page.getByTitle("Images & files", { exact: true }).click();

  const editor = page.locator("[data-fb-attachment-editor]");
  await expect(editor).toContainText("Add pictures or documents that help the person answer");
  const png = Buffer.from(PNG.split(",")[1]!, "base64");
  await editor.locator("[data-fb-attachment-input]").setInputFiles([
    { name: "a.png", mimeType: "image/png", buffer: png },
    { name: "b.png", mimeType: "image/png", buffer: png },
  ]);
  const cards = editor.locator("[data-fb-attachment-card]");
  await expect(cards).toHaveCount(2);
  await expect(page.locator("[data-fb-attachment-image] img")).toHaveCount(2);

  await cards.nth(0).getByRole("textbox").fill("Front");
  await cards.nth(0).getByRole("textbox").press("Tab");
  await cards.nth(1).getByRole("textbox").fill("Back");
  await cards.nth(1).getByRole("textbox").press("Tab");
  await expect(page.locator("[data-fb-attachment-image] figcaption")).toHaveText(["Front", "Back"]);

  await cards.nth(1).getByRole("button", { name: "Move image 2 earlier" }).click();
  await expect(page.locator("[data-fb-attachment-image] figcaption")).toHaveText(["Back", "Front"]);

  await cards.nth(0).getByRole("button", { name: "Remove image 1" }).click();
  await expect(cards).toHaveCount(1);
  await expect(page.locator("[data-fb-attachment-image] figcaption")).toHaveText(["Front"]);
});

test("a document is attached, described and shown as a file next to the pictures", async ({ playground, page }) => {
  await playground.tab("JSON");
  await playground.jsonEditor().fill(JSON.stringify({ elements: [{ type: "text", name: "q1", title: "Q one" }] }));
  await page.getByRole("button", { name: "Apply" }).click();
  await page.locator(".svc-question__content").first().click();
  await page.locator(".svc-question__content-actions").getByTitle(/open settings/i).first().click();
  await expect(page.getByRole("textbox", { name: "Question name" })).toBeFocused();
  await page.getByTitle("Images & files", { exact: true }).click();

  const editor = page.locator("[data-fb-attachment-editor]");
  const png = Buffer.from(PNG.split(",")[1]!, "base64");
  await editor.locator("[data-fb-attachment-input]").setInputFiles([
    { name: "lab-form.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 test") },
    { name: "a.png", mimeType: "image/png", buffer: png },
    { name: "notes.exe", mimeType: "application/x-msdownload", buffer: Buffer.from("MZ") },
  ]);
  // Pictures and documents sit in their own sections, each with its own add tile
  const pictures = editor.locator('[data-fb-attachment-section="image"] [data-fb-attachment-card]');
  const documents = editor.locator('[data-fb-attachment-section="document"] [data-fb-attachment-card]');
  await expect(pictures).toHaveCount(1);
  await expect(documents).toHaveCount(1);
  await expect(editor.getByRole("heading", { name: /^Images/ })).toBeVisible();
  await expect(editor.getByRole("heading", { name: /^Documents/ })).toBeVisible();
  await expect(editor.getByRole("button", { name: "Add image" })).toBeVisible();
  await expect(editor.getByRole("button", { name: "Add document" })).toBeVisible();
  await expect(documents.first()).toContainText("lab-form.pdf");
  await expect(page.locator("[data-fb-attachment-image] img")).toHaveCount(1);
  // With both kinds the question names each group
  await expect(page.locator("[data-fb-attachment-heading]")).toHaveText(["Images", "Documents"]);

  await documents.first().getByRole("textbox").fill("Lab request form");
  await documents.first().getByRole("textbox").press("Tab");
  const file = page.locator("[data-fb-attachment-files] li.fb-attachment-file");
  await expect(file).toHaveCount(1);
  await expect(file).toContainText("Lab request form");
  await expect(file).toContainText("lab-form.pdf");
  // The designer's canvas ignores clicks inside a question; in Fill a PDF can be shown or saved
  await playground.tab("Fill");
  const filled = page.locator("[data-fb-attachment-files] li.fb-attachment-file");
  await expect(filled.getByRole("button", { name: "Open: Lab request form" })).toBeVisible();
  const download = page.waitForEvent("download");
  await filled.getByRole("button", { name: "Download: Lab request form" }).click();
  expect((await download).suggestedFilename()).toBe("lab-form.pdf");
});

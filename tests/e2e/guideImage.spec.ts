import { expect, test } from "./fixtures.ts";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAIAAAADnC86AAAAL0lEQVR4nO3NMQ0AAAgDsEmbfxVIwQQJT5P+zbQvIhaLxWKxWCwWi8VisVgsFt9ZnfOYeefP9BkAAAAASUVORK5CYII=";

test("a question's guide image shows in the designer", async ({ playground, page }) => {
  await playground.tab("JSON");
  await playground
    .jsonEditor()
    .fill(JSON.stringify({ elements: [{ type: "text", name: "q1", title: "Q one", guideImage: PNG, guideImageAlt: "Body map" }] }));
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.locator(".svc-creator")).toContainText("Q one");

  const image = page.locator("[data-fb-guide-image] img");
  await expect(image).toHaveCount(1);
  await expect(image).toHaveAttribute("alt", "Body map");

});

test("a gallery of guide images shows in the designer, with captions", async ({ playground, page }) => {
  await playground.tab("JSON");
  await playground.jsonEditor().fill(
    JSON.stringify({
      elements: [
        {
          type: "text",
          name: "q1",
          title: "Q one",
          guideImages: [
            { value: "a", imageLink: PNG, text: "Front" },
            { value: "b", imageLink: PNG, text: "Back" },
          ],
        },
      ],
    }),
  );
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.locator("[data-fb-guide-image] img")).toHaveCount(2);
  await expect(page.locator("[data-fb-guide-image] figcaption")).toHaveText(["Front", "Back"]);
});

test("pictures are added, described, reordered and removed in the Guide images tab", async ({ playground, page }) => {
  await playground.tab("JSON");
  await playground.jsonEditor().fill(JSON.stringify({ elements: [{ type: "text", name: "q1", title: "Q one" }] }));
  await page.getByRole("button", { name: "Apply" }).click();
  await page.locator(".svc-question__content").first().click();
  await page.locator(".svc-question__content-actions").getByTitle(/open settings/i).first().click();
  // The sidebar focuses its first field when its expand animation ends, which would flip the tab back
  await expect(page.getByRole("textbox", { name: "Question name" })).toBeFocused();
  await page.getByTitle("Guide images", { exact: true }).click();

  const editor = page.locator("[data-fb-gallery-editor]");
  await expect(editor).toContainText("Add pictures that help the person answer");
  const png = Buffer.from(PNG.split(",")[1]!, "base64");
  await editor.locator("[data-fb-gallery-input]").setInputFiles([
    { name: "a.png", mimeType: "image/png", buffer: png },
    { name: "b.png", mimeType: "image/png", buffer: png },
  ]);
  const cards = editor.locator("[data-fb-gallery-card]");
  await expect(cards).toHaveCount(2);
  await expect(page.locator("[data-fb-guide-image] img")).toHaveCount(2);

  await cards.nth(0).getByRole("textbox").fill("Front");
  await cards.nth(0).getByRole("textbox").press("Tab");
  await cards.nth(1).getByRole("textbox").fill("Back");
  await cards.nth(1).getByRole("textbox").press("Tab");
  await expect(page.locator("[data-fb-guide-image] figcaption")).toHaveText(["Front", "Back"]);

  await cards.nth(1).getByRole("button", { name: "Move image 2 earlier" }).click();
  await expect(page.locator("[data-fb-guide-image] figcaption")).toHaveText(["Back", "Front"]);

  await cards.nth(0).getByRole("button", { name: "Remove image 1" }).click();
  await expect(cards).toHaveCount(1);
  await expect(page.locator("[data-fb-guide-image] figcaption")).toHaveText(["Front"]);
});

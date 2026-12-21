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

test("the gallery list heads its caption column Description", async ({ playground, page }) => {
  await playground.tab("JSON");
  await playground.jsonEditor().fill(JSON.stringify({ elements: [{ type: "text", name: "q1", title: "Q one", guideImages: [{ value: "a", imageLink: "https://x.test/a.png" }] }] }));
  await page.getByRole("button", { name: "Apply" }).click();
  await page.locator(".svc-question__content").first().click();
  await page.locator(".svc-question__content-actions").getByTitle(/open settings/i).first().click();
  await page.waitForTimeout(800);
  await page.getByTitle("Guide images", { exact: true }).click();
  await expect(page.getByText("Description", { exact: true }).locator("visible=true").first()).toBeVisible();
  await expect(page.getByText("Alt text", { exact: true })).toHaveCount(0);
});

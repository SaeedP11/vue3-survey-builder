import { describe, expect, it } from "vitest";
import { createApp } from "vue";
import { createI18n } from "vue-i18n";
import { useSurveyModel } from "../../src/composables/useSurveyModel";

function build(json: object) {
  let model!: ReturnType<typeof useSurveyModel>;
  const app = createApp({
    setup() {
      model = useSurveyModel(json);
      return () => null;
    },
  });
  app.use(createI18n({ legacy: false, locale: "en", messages: { en: {} } }));
  app.mount(document.createElement("div"));
  return model;
}

const base = { elements: [{ type: "text", name: "q1" }] };

describe("classic mode greeting", () => {
  it("puts the greeting on a start page with the start button label", () => {
    const s = build({ ...base, chatConfig: { greeting: "Hello", startButton: "Go" } });
    expect(s.firstPageIsStartPage).toBe(true);
    expect(s.startSurveyText).toBe("Go");
    expect((s.pages[0].elements[0] as unknown as { html: string }).html).toContain("Hello");
  });

  it("shows the greeting above the first page without a start button", () => {
    const s = build({ ...base, chatConfig: { greeting: "Hello" } });
    expect(s.firstPageIsStartPage).toBe(false);
    expect(s.pages[0].elements[0].name).toBe("chatGreetingText");
  });

  it("leaves surveys without a greeting alone", () => {
    expect(build(base).pageCount).toBe(1);
  });
});
